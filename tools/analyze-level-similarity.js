#!/usr/bin/env node
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const root = path.resolve(__dirname, '..');
const levelsDir = path.join(root, 'niveles');
const starterLevelsFile = path.join(root, 'src', 'levels', 'pocketLevels.ts');

const bucketLabels = [100, 90, 80, 70, 60, 50, 40, 30, 20, 10, 0];

const args = process.argv.slice(2);
const jsonOutput = args.includes('--json');

function numberFlag(name, fallback) {
  const prefix = `${name}=`;
  const arg = args.find(item => item.startsWith(prefix));

  if (!arg) {
    return fallback;
  }

  const value = Number(arg.slice(prefix.length));
  return Number.isFinite(value) ? value : fallback;
}

const topLimit = numberFlag('--top', 40);
const clusterThreshold = numberFlag('--clusters', 90);
const failAt = numberFlag('--fail-at', null);

const transforms = [
  {
    id: 'identity',
    label: 'misma orientacion',
    point: ({ x, y }) => ({ x, y }),
  },
  {
    id: 'rotate90',
    label: 'rotada 90 grados',
    point: ({ x, y }, width, height) => ({ x: height - 1 - y, y: x }),
  },
  {
    id: 'rotate180',
    label: 'rotada 180 grados',
    point: ({ x, y }, width, height) => ({ x: width - 1 - x, y: height - 1 - y }),
  },
  {
    id: 'rotate270',
    label: 'rotada 270 grados',
    point: ({ x, y }, width) => ({ x: y, y: width - 1 - x }),
  },
  {
    id: 'mirrorX',
    label: 'espejo horizontal',
    point: ({ x, y }, width) => ({ x: width - 1 - x, y }),
  },
  {
    id: 'mirrorY',
    label: 'espejo vertical',
    point: ({ x, y }, width, height) => ({ x, y: height - 1 - y }),
  },
  {
    id: 'diagonal',
    label: 'diagonal principal',
    point: ({ x, y }) => ({ x: y, y: x }),
  },
  {
    id: 'antiDiagonal',
    label: 'diagonal inversa',
    point: ({ x, y }, width, height) => ({ x: width - 1 - y, y: height - 1 - x }),
  },
];

function catalogOrder(level, fallbackIndex) {
  const order = Number(level.export_metadata?.catalog_order ?? level.catalog_order);
  return Number.isFinite(order) ? order : 100000 + fallbackIndex;
}

function readGeneratedLevels() {
  if (!fs.existsSync(levelsDir)) {
    return [];
  }

  return fs
    .readdirSync(levelsDir)
    .filter(file => file.endsWith('.json'))
    .sort()
    .map((file, index) => {
      const fullPath = path.join(levelsDir, file);
      return {
        file,
        level: JSON.parse(fs.readFileSync(fullPath, 'utf8')),
        order: index,
        source: path.relative(root, fullPath),
      };
    })
    .sort((first, second) => {
      const firstOrder = catalogOrder(first.level, first.order);
      const secondOrder = catalogOrder(second.level, second.order);

      if (firstOrder !== secondOrder) {
        return firstOrder - secondOrder;
      }

      return first.file.localeCompare(second.file);
    })
    .map(item => ({
      ...item.level,
      source: item.source,
    }));
}

function extractStarterArray(source) {
  const anchor = source.indexOf('const starterPocketLevels');

  if (anchor < 0) {
    return '[]';
  }

  const assignment = source.indexOf('=', anchor);

  if (assignment < 0) {
    throw new Error('No pude encontrar la asignacion de starterPocketLevels.');
  }

  const start = source.indexOf('[', assignment);

  if (start < 0) {
    throw new Error('No pude encontrar el arreglo starterPocketLevels.');
  }

  let depth = 0;
  let quote = null;
  let escaped = false;

  for (let index = start; index < source.length; index += 1) {
    const char = source[index];

    if (quote) {
      if (escaped) {
        escaped = false;
      } else if (char === '\\') {
        escaped = true;
      } else if (char === quote) {
        quote = null;
      }
      continue;
    }

    if (char === '"' || char === "'" || char === '`') {
      quote = char;
      continue;
    }

    if (char === '[') {
      depth += 1;
      continue;
    }

    if (char === ']') {
      depth -= 1;

      if (depth === 0) {
        return source.slice(start, index + 1);
      }
    }
  }

  throw new Error('El arreglo starterPocketLevels parece estar incompleto.');
}

function readStarterLevels(generatedIds) {
  if (!fs.existsSync(starterLevelsFile)) {
    return [];
  }

  const source = fs.readFileSync(starterLevelsFile, 'utf8');
  const arraySource = extractStarterArray(source);
  const sandbox = {};

  vm.runInNewContext(`starterPocketLevels = ${arraySource};`, sandbox, {
    filename: starterLevelsFile,
  });

  return (sandbox.starterPocketLevels ?? [])
    .filter(level => level?.level_id && !generatedIds.has(level.level_id))
    .map(level => ({
      ...level,
      source: path.relative(root, starterLevelsFile),
    }));
}

function readCatalogLevels() {
  const generatedLevels = readGeneratedLevels();
  const generatedIds = new Set(generatedLevels.map(level => level.level_id));
  const starterLevels = readStarterLevels(generatedIds);

  return [...generatedLevels, ...starterLevels].map((level, index) => ({
    ...level,
    catalogIndex: index + 1,
  }));
}

function sideToMove(level) {
  const side = level.rules?.side_to_move;
  return side === 'black' ? 'black' : 'white';
}

function defenderSide(level) {
  return sideToMove(level) === 'black' ? 'white' : 'black';
}

function playerMoveLimit(level) {
  const side = sideToMove(level);
  const value =
    level.rules?.max_player_moves ??
    (side === 'black' ? level.rules?.max_black_moves : level.rules?.max_white_moves);

  return Number.isFinite(Number(value)) ? Number(value) : null;
}

function initialPieces(level) {
  return ['white', 'black'].flatMap(side =>
    (level.initial_position?.[side] ?? []).map(piece => ({
      id: piece.id,
      piece: piece.piece,
      side,
      x: piece.position?.x,
      y: piece.position?.y,
    })),
  );
}

function sameSquare(piece, point) {
  return piece.x === point?.x && piece.y === point?.y;
}

function applyMove(pieces, move) {
  if (!move?.to) {
    return pieces.map(piece => ({ ...piece }));
  }

  const movingIndex = pieces.findIndex(
    piece =>
      piece.id === move.piece_id ||
      (piece.side === move.side &&
        piece.piece === move.piece &&
        sameSquare(piece, move.from)),
  );

  if (movingIndex < 0) {
    return pieces.map(piece => ({ ...piece }));
  }

  const movingPiece = pieces[movingIndex];
  const movedPiece = {
    ...movingPiece,
    piece: move.promote_to ?? movingPiece.piece,
    x: move.to.x,
    y: move.to.y,
  };

  const withoutMovingOrCaptured = pieces.filter((piece, index) => {
    if (index === movingIndex) {
      return false;
    }

    if (move.capture && piece.id === move.capture) {
      return false;
    }

    return !(piece.x === move.to.x && piece.y === move.to.y);
  });

  const withMovedPiece = [...withoutMovingOrCaptured, movedPiece];

  if (move.rook_id && move.rook_to) {
    return withMovedPiece.map(piece =>
      piece.id === move.rook_id
        ? {
            ...piece,
            x: move.rook_to.x,
            y: move.rook_to.y,
          }
        : piece,
    );
  }

  return withMovedPiece;
}

function applyLine(pieces, moves) {
  return (moves ?? []).reduce((current, move) => applyMove(current, move), pieces);
}

function playerMoves(level) {
  const playerSide = sideToMove(level);
  return (level.main_line ?? []).filter(move => move.side === playerSide);
}

function lastPlayerMove(level) {
  const moves = playerMoves(level);
  return moves[moves.length - 1] ?? null;
}

function transformsFor(level) {
  const width = level.board_size?.width;
  const height = level.board_size?.height;

  if (width === height) {
    return transforms;
  }

  return transforms.filter(transform =>
    ['identity', 'rotate180', 'mirrorX', 'mirrorY'].includes(transform.id),
  );
}

function pointKey(point) {
  return `${point.x},${point.y}`;
}

function roleFor(piece, playerSide) {
  return piece.side === playerSide ? 'player' : 'defender';
}

function transformPoint(point, level, transform) {
  return transform.point(point, level.board_size.width, level.board_size.height);
}

function pieceTokens(pieces, level, transform) {
  const playerSide = sideToMove(level);

  return pieces
    .map(piece => {
      const point = transformPoint(piece, level, transform);
      return `piece:${roleFor(piece, playerSide)}:${piece.piece}:${pointKey(point)}`;
    })
    .sort();
}

function materialTokens(pieces, level) {
  const playerSide = sideToMove(level);

  return pieces
    .map(piece => `material:${roleFor(piece, playerSide)}:${piece.piece}`)
    .sort();
}

function movePiece(level, move) {
  if (!move) {
    return null;
  }

  return (
    move.piece ??
    initialPieces(level).find(piece => piece.id === move.piece_id)?.piece ??
    null
  );
}

function moveTokens(level, transform) {
  const move = lastPlayerMove(level);

  if (!move?.from || !move?.to) {
    return [];
  }

  const piece = movePiece(level, move) ?? 'unknown';
  const from = transformPoint(move.from, level, transform);
  const to = transformPoint(move.to, level, transform);
  const dx = to.x - from.x;
  const dy = to.y - from.y;

  return [
    `move:piece:${piece}`,
    `move:from:${pointKey(from)}`,
    `move:to:${pointKey(to)}`,
    `move:line:${pointKey(from)}>${pointKey(to)}`,
    `move:vector:${dx},${dy}`,
    `move:capture:${move.capture ? 'yes' : 'no'}`,
  ];
}

function prepareLevel(level) {
  const initial = initialPieces(level);
  const final = applyLine(initial, level.main_line);

  return {
    level,
    boardKey: `${level.board_size?.width}x${level.board_size?.height}`,
    defenderSide: defenderSide(level),
    difficulty: level.difficulty ?? 'sin dificultad',
    final,
    initial,
    material: materialTokens(initial, level),
    moveLimit: playerMoveLimit(level),
    playerMoveCount: playerMoves(level).length,
    pieceCount: initial.length,
  };
}

function dice(firstTokens, secondTokens) {
  if (firstTokens.length === 0 && secondTokens.length === 0) {
    return 1;
  }

  if (firstTokens.length === 0 || secondTokens.length === 0) {
    return 0;
  }

  const counts = new Map();

  for (const token of firstTokens) {
    counts.set(token, (counts.get(token) ?? 0) + 1);
  }

  let matches = 0;

  for (const token of secondTokens) {
    const count = counts.get(token) ?? 0;

    if (count > 0) {
      matches += 1;
      counts.set(token, count - 1);
    }
  }

  return (2 * matches) / (firstTokens.length + secondTokens.length);
}

function compareWithTransform(first, second, transform) {
  const initialScore = dice(
    pieceTokens(first.initial, first.level, transforms[0]),
    pieceTokens(second.initial, second.level, transform),
  );
  const finalScore = dice(
    pieceTokens(first.final, first.level, transforms[0]),
    pieceTokens(second.final, second.level, transform),
  );
  const moveScore = dice(
    moveTokens(first.level, transforms[0]),
    moveTokens(second.level, transform),
  );
  const materialScore = dice(first.material, second.material);
  const moveLimitScore = first.moveLimit === second.moveLimit ? 1 : 0;

  const score =
    initialScore * 0.3 +
    finalScore * 0.3 +
    moveScore * 0.25 +
    materialScore * 0.1 +
    moveLimitScore * 0.05;

  return {
    finalScore,
    initialScore,
    materialScore,
    moveLimitScore,
    moveScore,
    score,
    transform,
  };
}

function compareLevels(first, second) {
  if (first.boardKey !== second.boardKey) {
    return null;
  }

  return transformsFor(second.level)
    .map(transform => compareWithTransform(first, second, transform))
    .sort((a, b) => b.score - a.score)[0];
}

function bucketFor(percent) {
  if (percent >= 100) {
    return 100;
  }

  return Math.max(0, Math.floor(percent / 10) * 10);
}

function pairLabel(level) {
  return `#${level.catalogIndex} ${level.level_id} (${level.title})`;
}

function buildPairs(preparedLevels) {
  const buckets = Object.fromEntries(bucketLabels.map(label => [label, 0]));
  const pairs = [];
  let sameBoardPairs = 0;
  let skippedDifferentBoardPairs = 0;

  for (let firstIndex = 0; firstIndex < preparedLevels.length; firstIndex += 1) {
    for (let secondIndex = firstIndex + 1; secondIndex < preparedLevels.length; secondIndex += 1) {
      const first = preparedLevels[firstIndex];
      const second = preparedLevels[secondIndex];
      const result = compareLevels(first, second);

      if (!result) {
        skippedDifferentBoardPairs += 1;
        continue;
      }

      sameBoardPairs += 1;

      const percent = Math.round(result.score * 100);
      buckets[bucketFor(percent)] += 1;
      pairs.push({
        board: first.boardKey,
        components: {
          final: Math.round(result.finalScore * 100),
          initial: Math.round(result.initialScore * 100),
          material: Math.round(result.materialScore * 100),
          move: Math.round(result.moveScore * 100),
          moveLimit: Math.round(result.moveLimitScore * 100),
        },
        first: first.level,
        percent,
        second: second.level,
        transform: result.transform.label,
      });
    }
  }

  return {
    buckets,
    pairs: pairs.sort((a, b) => b.percent - a.percent),
    sameBoardPairs,
    skippedDifferentBoardPairs,
  };
}

function uniqueLevelsAt(pairs, threshold) {
  const ids = new Set();

  for (const pair of pairs) {
    if (pair.percent >= threshold) {
      ids.add(pair.first.level_id);
      ids.add(pair.second.level_id);
    }
  }

  return ids.size;
}

function buildClusters(levels, pairs, threshold) {
  const parents = new Map(levels.map(level => [level.level_id, level.level_id]));

  function find(id) {
    const parent = parents.get(id);

    if (parent === id) {
      return id;
    }

    const rootParent = find(parent);
    parents.set(id, rootParent);
    return rootParent;
  }

  function union(firstId, secondId) {
    const firstRoot = find(firstId);
    const secondRoot = find(secondId);

    if (firstRoot !== secondRoot) {
      parents.set(secondRoot, firstRoot);
    }
  }

  for (const pair of pairs) {
    if (pair.percent >= threshold) {
      union(pair.first.level_id, pair.second.level_id);
    }
  }

  const clusters = new Map();

  for (const level of levels) {
    const rootId = find(level.level_id);
    const cluster = clusters.get(rootId) ?? [];
    cluster.push(level);
    clusters.set(rootId, cluster);
  }

  const strongestPairByCluster = new Map();

  for (const pair of pairs) {
    if (pair.percent < threshold) {
      continue;
    }

    const rootId = find(pair.first.level_id);
    const strongest = strongestPairByCluster.get(rootId);

    if (!strongest || pair.percent > strongest.percent) {
      strongestPairByCluster.set(rootId, pair);
    }
  }

  return [...clusters.entries()]
    .map(([rootId, cluster]) => ({
      levels: cluster.sort((a, b) => a.catalogIndex - b.catalogIndex),
      rootId,
      strongestPair: strongestPairByCluster.get(rootId),
    }))
    .filter(cluster => cluster.levels.length > 1)
    .sort((a, b) => {
      if (b.levels.length !== a.levels.length) {
        return b.levels.length - a.levels.length;
      }

      return (b.strongestPair?.percent ?? 0) - (a.strongestPair?.percent ?? 0);
    });
}

function printReport(levels, result) {
  const highThresholds = [100, 90, 80, 70, 60, 50];
  const topPairs = result.pairs.slice(0, topLimit);
  const clusters = buildClusters(levels, result.pairs, clusterThreshold);
  const failingPairs =
    failAt === null ? [] : result.pairs.filter(pair => pair.percent >= failAt);

  console.log('Analisis de similitud de niveles');
  console.log('---------------------------------');
  console.log(`Niveles: ${levels.length}`);
  console.log(`Pares comparados con mismo tablero: ${result.sameBoardPairs}`);
  console.log(`Pares ignorados por tablero distinto: ${result.skippedDifferentBoardPairs}`);
  console.log('');
  console.log('Pares por porcentaje:');

  for (const bucket of bucketLabels) {
    console.log(`  ${String(bucket).padStart(3, ' ')}%: ${result.buckets[bucket]}`);
  }

  console.log('');
  console.log('Niveles involucrados por umbral:');

  for (const threshold of highThresholds) {
    console.log(`  >= ${threshold}%: ${uniqueLevelsAt(result.pairs, threshold)}`);
  }

  console.log('');
  console.log(`Clusters >= ${clusterThreshold}%: ${clusters.length}`);

  for (const cluster of clusters.slice(0, 12)) {
    const names = cluster.levels
      .map(level => `#${level.catalogIndex} ${level.level_id}`)
      .join(', ');
    const strongest = cluster.strongestPair
      ? `${cluster.strongestPair.percent}% (${cluster.strongestPair.transform})`
      : 'sin par fuerte';
    console.log(`  ${cluster.levels.length} niveles | max ${strongest}: ${names}`);
  }

  console.log('');
  console.log(`Top ${topPairs.length} pares mas parecidos:`);

  for (const pair of topPairs) {
    const parts = [
      `ini ${pair.components.initial}%`,
      `final ${pair.components.final}%`,
      `jugada ${pair.components.move}%`,
      `material ${pair.components.material}%`,
    ];
    console.log(
      `  ${String(pair.percent).padStart(3, ' ')}% | ${pair.board} | ${pair.transform} | ${parts.join(', ')}`,
    );
    console.log(`       ${pairLabel(pair.first)}`);
    console.log(`       ${pairLabel(pair.second)}`);
  }

  if (failAt !== null) {
    console.log('');
    console.log(
      failingPairs.length > 0
        ? `Fallo: ${failingPairs.length} par(es) tienen similitud >= ${failAt}%.`
        : `OK: no hay pares con similitud >= ${failAt}%.`,
    );
  }
}

const catalogLevels = readCatalogLevels();
const preparedLevels = catalogLevels.map(prepareLevel);
const result = buildPairs(preparedLevels);
const clusters = buildClusters(catalogLevels, result.pairs, clusterThreshold);

if (jsonOutput) {
  console.log(
    JSON.stringify(
      {
        buckets: result.buckets,
        clusterThreshold,
        clusters: clusters.map(cluster => ({
          levels: cluster.levels.map(level => ({
            catalogIndex: level.catalogIndex,
            level_id: level.level_id,
            title: level.title,
          })),
          strongestPair: cluster.strongestPair
            ? {
                first: cluster.strongestPair.first.level_id,
                percent: cluster.strongestPair.percent,
                second: cluster.strongestPair.second.level_id,
                transform: cluster.strongestPair.transform,
              }
            : null,
        })),
        pairs: result.pairs.slice(0, topLimit).map(pair => ({
          board: pair.board,
          components: pair.components,
          first: {
            catalogIndex: pair.first.catalogIndex,
            level_id: pair.first.level_id,
            title: pair.first.title,
          },
          percent: pair.percent,
          second: {
            catalogIndex: pair.second.catalogIndex,
            level_id: pair.second.level_id,
            title: pair.second.title,
          },
          transform: pair.transform,
        })),
        sameBoardPairs: result.sameBoardPairs,
        skippedDifferentBoardPairs: result.skippedDifferentBoardPairs,
        failAt,
        failedPairCount:
          failAt === null
            ? 0
            : result.pairs.filter(pair => pair.percent >= failAt).length,
        totalLevels: catalogLevels.length,
        uniqueLevelsAt: Object.fromEntries(
          [100, 90, 80, 70, 60, 50].map(threshold => [
            threshold,
            uniqueLevelsAt(result.pairs, threshold),
          ]),
        ),
      },
      null,
      2,
    ),
  );
} else {
  printReport(catalogLevels, result);
}

if (failAt !== null && result.pairs.some(pair => pair.percent >= failAt)) {
  process.exitCode = 1;
}
