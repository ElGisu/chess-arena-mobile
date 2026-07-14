import type { PocketLevel } from '../chess/pocketLevelEngine';
import {
  generatedPocketLevelCatalog,
  getGeneratedPocketLevelById,
  getGeneratedPocketLevelByIndex,
  hasGeneratedPocketLevel,
} from './generatedPocketLevels';
import type { PocketLevelCatalogItem } from './generatedPocketLevels';

const starterPocketLevels: PocketLevel[] = [
  {
    level_id: 'nivel_001_facil_torre_directa_3x3',
    title: 'Dama diagonal',
    difficulty: 'facil',
    board_size: {
      height: 3,
      width: 3,
    },
    rules: {
      castling: false,
      max_player_moves: 1,
      max_white_moves: 1,
      objective: 'Dar jaque mate en exactamente 1 movimiento de blancas.',
      promotion: false,
      side_to_move: 'white',
    },
    initial_position: {
      black: [
        {
          id: 'BK',
          name: 'Rey negro',
          piece: 'king',
          position: { x: 1, y: 2 },
        },
        {
          id: 'BB',
          name: 'Alfil negro',
          piece: 'bishop',
          position: { x: 2, y: 1 },
        },
      ],
      white: [
        {
          id: 'WK',
          name: 'Rey blanco',
          piece: 'king',
          position: { x: 2, y: 0 },
        },
        {
          id: 'WN',
          name: 'Caballo blanco',
          piece: 'knight',
          position: { x: 0, y: 2 },
        },
        {
          id: 'WQ',
          name: 'Dama blanca',
          piece: 'queen',
          position: { x: 0, y: 0 },
        },
      ],
    },
    main_line: [
      {
        side: 'white',
        piece_id: 'WQ',
        piece: 'queen',
        from: { x: 0, y: 0 },
        to: { x: 1, y: 1 },
        capture: null,
        check: true,
        checkmate: true,
        description: 'La dama entra en diagonal y el caballo tapa la salida.',
      },
    ],
  },
  {
    level_id: 'nivel_002_facil_dama_candado_3x3',
    title: 'Candado oscuro',
    difficulty: 'facil',
    board_size: {
      height: 3,
      width: 3,
    },
    rules: {
      side_to_move: 'black',
      objective: 'Dar jaque mate en 1 movimiento.',
      max_black_moves: 1,
    },
    initial_position: {
      white: [
        {
          id: 'WK',
          name: 'Rey blanco',
          piece: 'king',
          position: { x: 2, y: 2 },
        },
        {
          id: 'WP',
          name: 'Peon blanco',
          piece: 'pawn',
          position: { x: 2, y: 1 },
        },
      ],
      black: [
        {
          id: 'BK',
          name: 'Rey negro',
          piece: 'king',
          position: { x: 0, y: 2 },
        },
        {
          id: 'BQ',
          name: 'Dama negra',
          piece: 'queen',
          position: { x: 0, y: 1 },
        },
        {
          id: 'BB',
          name: 'Alfil negro',
          piece: 'bishop',
          position: { x: 1, y: 0 },
        },
      ],
    },
    main_line: [
      {
        side: 'black',
        piece_id: 'BQ',
        piece: 'queen',
        from: { x: 0, y: 1 },
        to: { x: 0, y: 0 },
        capture: null,
        check: true,
        checkmate: true,
        description: 'La dama negra cierra la columna con apoyo del alfil.',
      },
    ],
  },
  {
    level_id: 'nivel_01_dificil_torre_fantasma',
    title: 'La torre fantasma',
    difficulty: 'dificil',
    board_size: {
      width: 4,
      height: 4,
    },
    rules: {
      side_to_move: 'white',
      objective: 'Dar jaque mate en maximo 3 movimientos blancos.',
      max_white_moves: 3,
    },
    initial_position: {
      white: [
        {
          id: 'WK',
          piece: 'king',
          name: 'Rey blanco',
          position: { x: 2, y: 3 },
        },
        {
          id: 'WQ',
          piece: 'queen',
          name: 'Dama blanca',
          position: { x: 1, y: 1 },
        },
        {
          id: 'WR',
          piece: 'rook',
          name: 'Torre blanca',
          position: { x: 1, y: 2 },
        },
      ],
      black: [
        {
          id: 'BK',
          piece: 'king',
          name: 'Rey negro',
          position: { x: 3, y: 0 },
        },
        {
          id: 'BR',
          piece: 'rook',
          name: 'Torre negra',
          position: { x: 0, y: 2 },
        },
        {
          id: 'BB',
          piece: 'bishop',
          name: 'Alfil negro',
          position: { x: 2, y: 1 },
        },
      ],
    },
    main_line: [
      {
        side: 'white',
        piece_id: 'WR',
        piece: 'rook',
        from: { x: 1, y: 2 },
        to: { x: 0, y: 2 },
        capture: 'BR',
        check: false,
        checkmate: false,
        description: 'La torre elimina la defensa mas peligrosa.',
      },
      {
        side: 'black',
        piece_id: 'BB',
        piece: 'bishop',
        from: { x: 2, y: 1 },
        to: { x: 3, y: 2 },
        capture: null,
        check: false,
        checkmate: false,
        description: 'El alfil intenta abrir una salida.',
      },
      {
        side: 'white',
        piece_id: 'WK',
        piece: 'king',
        from: { x: 2, y: 3 },
        to: { x: 2, y: 2 },
        capture: null,
        check: false,
        checkmate: false,
        description: 'El rey blanco baja para cerrar la red.',
      },
      {
        side: 'black',
        piece_id: 'BB',
        piece: 'bishop',
        from: { x: 3, y: 2 },
        to: { x: 2, y: 1 },
        capture: null,
        check: false,
        checkmate: false,
        description: 'El alfil vuelve al bloqueo.',
      },
      {
        side: 'white',
        piece_id: 'WQ',
        piece: 'queen',
        from: { x: 1, y: 1 },
        to: { x: 2, y: 1 },
        capture: 'BB',
        check: true,
        checkmate: true,
        description: 'La dama captura el alfil y remata.',
      },
    ],
  },
];

const starterPocketLevelCatalog: PocketLevelCatalogItem[] = starterPocketLevels
  .filter(starter => !hasGeneratedPocketLevel(starter.level_id))
  .map(({ difficulty, level_id, title }) => ({
    difficulty,
    level_id,
    title,
  }));

export const pocketLevelCatalog: PocketLevelCatalogItem[] = [
  ...generatedPocketLevelCatalog,
  ...starterPocketLevelCatalog,
];

export const pocketLevelCount = pocketLevelCatalog.length;

export function getPocketLevelByIndex(
  index: number,
): PocketLevel | undefined {
  const catalogItem = pocketLevelCatalog[index];

  if (!catalogItem) {
    return undefined;
  }

  return (
    getGeneratedPocketLevelByIndex(index) ??
    starterPocketLevels.find(level => level.level_id === catalogItem.level_id)
  );
}

export function getPocketLevelById(levelId: string): PocketLevel | undefined {
  return (
    getGeneratedPocketLevelById(levelId) ??
    starterPocketLevels.find(level => level.level_id === levelId)
  );
}

export function getPocketLevelIndexById(levelId: string): number {
  return pocketLevelCatalog.findIndex(level => level.level_id === levelId);
}
