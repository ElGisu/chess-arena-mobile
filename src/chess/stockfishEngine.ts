import { useCallback, useEffect, useState } from 'react';
import {
  EmitterSubscription,
  NativeEventEmitter,
  NativeModule,
  NativeModules,
} from 'react-native';

type StockfishNativeModule = {
  stockfishLoop: () => void;
  stopStockfish: () => void;
  sendCommandToStockfish: (command: string) => void;
};

export type StockfishRequestOptions = {
  botElo?: number;
  maxStrength?: boolean;
  moveTimeMs?: number;
  priority?: 'bot' | 'hint';
};

type QueuedMoveRequest = {
  cancelled: boolean;
  drainTimeoutId?: ReturnType<typeof setTimeout>;
  fen: string;
  moveTimeMs: number;
  options: StockfishRequestOptions;
  priority: 'bot' | 'hint';
  resolve: (move: string | null) => void;
  timeoutId?: ReturnType<typeof setTimeout>;
};

let isRunning = false;
let listenersReady = false;
let outputSubscription: EmitterSubscription | undefined;
let errorSubscription: EmitterSubscription | undefined;
let activeRequest: QueuedMoveRequest | null = null;
let requestQueue: QueuedMoveRequest[] = [];
let lastEngineConfigKey: string | null = null;

function getStockfishModule(): StockfishNativeModule | null {
  const maybeModule = NativeModules.ReactNativeStockfish as
    | StockfishNativeModule
    | undefined;

  return maybeModule ?? null;
}

export function hasStockfishEngine(): boolean {
  return Boolean(getStockfishModule());
}

function parseBestMove(output: string): string | null | undefined {
  const bestMove = output.match(/\bbestmove\s+(\S+)/);

  if (!bestMove) {
    return undefined;
  }

  const move = bestMove[1];

  if (move === '(none)' || move === '0000') {
    return null;
  }

  return /^[a-h][1-8][a-h][1-8][qrbn]?$/.test(move) ? move : null;
}

function toEventModule(nativeModule: StockfishNativeModule): NativeModule {
  return {
    ...nativeModule,
    addListener: () => undefined,
    removeListeners: () => undefined,
  } as unknown as NativeModule;
}

function getSkillLevel(botElo: number): number {
  return Math.max(0, Math.min(20, Math.round((botElo - 400) / 140)));
}

function getLimitedElo(botElo: number): number {
  return Math.max(1320, Math.min(3190, botElo));
}

function sendCommand(command: string): boolean {
  const nativeModule = getStockfishModule();

  if (!nativeModule) {
    return false;
  }

  nativeModule.sendCommandToStockfish(command);
  return true;
}

function configureSearch(options: StockfishRequestOptions) {
  const botElo = options.botElo ?? 3200;
  const maxStrength = options.maxStrength ?? botElo >= 3200;

  const configKey = maxStrength
    ? 'max'
    : `${getSkillLevel(botElo)}:${botElo >= 1320 ? getLimitedElo(botElo) : 0}`;

  if (lastEngineConfigKey === configKey) {
    return;
  }

  if (maxStrength) {
    sendCommand('setoption name UCI_LimitStrength value false');
    sendCommand('setoption name Skill Level value 20');
    lastEngineConfigKey = configKey;
    return;
  }

  sendCommand(`setoption name Skill Level value ${getSkillLevel(botElo)}`);

  if (botElo >= 1320) {
    sendCommand('setoption name UCI_LimitStrength value true');
    sendCommand(`setoption name UCI_Elo value ${getLimitedElo(botElo)}`);
  } else {
    sendCommand('setoption name UCI_LimitStrength value false');
  }

  lastEngineConfigKey = configKey;
}

function clearRequestTimers(request: QueuedMoveRequest) {
  if (request.timeoutId) {
    clearTimeout(request.timeoutId);
    request.timeoutId = undefined;
  }

  if (request.drainTimeoutId) {
    clearTimeout(request.drainTimeoutId);
    request.drainTimeoutId = undefined;
  }
}

function finishActiveRequest(move: string | null) {
  const request = activeRequest;

  if (!request) {
    return;
  }

  clearRequestTimers(request);
  activeRequest = null;

  if (!request.cancelled) {
    request.resolve(move);
  }

  setTimeout(processQueue, 0);
}

function drainCancelledRequest() {
  const request = activeRequest;

  if (!request?.cancelled) {
    return;
  }

  clearRequestTimers(request);
  activeRequest = null;
  setTimeout(processQueue, 0);
}

function cancelActiveHintForBot() {
  const request = activeRequest;

  if (!request || request.priority !== 'hint' || request.cancelled) {
    return;
  }

  clearRequestTimers(request);
  request.cancelled = true;
  request.resolve(null);
  sendCommand('stop');
  request.drainTimeoutId = setTimeout(drainCancelledRequest, 120);
}

function removeQueuedHints() {
  requestQueue = requestQueue.filter(request => {
    if (request.priority !== 'hint') {
      return true;
    }

    request.resolve(null);
    return false;
  });
}

function handleEngineOutput(output: string) {
  const move = parseBestMove(output);

  if (move === undefined || !activeRequest) {
    return;
  }

  if (activeRequest.cancelled) {
    drainCancelledRequest();
    return;
  }

  finishActiveRequest(move);
}

function handleEngineError() {
  finishActiveRequest(null);
}

function ensureListeners(nativeModule: StockfishNativeModule) {
  if (listenersReady) {
    return;
  }

  const eventEmitter = new NativeEventEmitter(toEventModule(nativeModule));

  outputSubscription = eventEmitter.addListener(
    'stockfish-output',
    handleEngineOutput,
  );
  errorSubscription = eventEmitter.addListener(
    'stockfish-error',
    handleEngineError,
  );
  listenersReady = true;
}

export function warmUpStockfish(): boolean {
  const nativeModule = getStockfishModule();

  if (!nativeModule) {
    return false;
  }

  ensureListeners(nativeModule);

  if (!isRunning) {
    nativeModule.stockfishLoop();
    isRunning = true;
    nativeModule.sendCommandToStockfish('uci');
    nativeModule.sendCommandToStockfish('isready');
    nativeModule.sendCommandToStockfish('ucinewgame');
    nativeModule.sendCommandToStockfish('setoption name Threads value 1');
    nativeModule.sendCommandToStockfish('setoption name Hash value 16');
    nativeModule.sendCommandToStockfish('setoption name Move Overhead value 20');
    nativeModule.sendCommandToStockfish(
      'setoption name UCI_LimitStrength value false',
    );
    nativeModule.sendCommandToStockfish('setoption name Skill Level value 20');
  }

  return true;
}

function startRequest(request: QueuedMoveRequest) {
  if (!warmUpStockfish()) {
    request.resolve(null);
    setTimeout(processQueue, 0);
    return;
  }

  activeRequest = request;
  request.timeoutId = setTimeout(() => {
    if (activeRequest !== request) {
      return;
    }

    request.cancelled = true;
    request.resolve(null);
    sendCommand('stop');
    request.drainTimeoutId = setTimeout(drainCancelledRequest, 120);
  }, request.moveTimeMs + 900);

  configureSearch(request.options);
  sendCommand(`position fen ${request.fen}`);
  sendCommand(`go movetime ${request.moveTimeMs}`);
}

function processQueue() {
  if (activeRequest || !requestQueue.length) {
    return;
  }

  const nextRequest = requestQueue.shift();

  if (nextRequest) {
    startRequest(nextRequest);
  }
}

export function requestStockfishMove(
  fen: string,
  options: StockfishRequestOptions = {},
): Promise<string | null> {
  return new Promise(resolve => {
    const priority = options.priority ?? 'bot';

    if (!warmUpStockfish()) {
      resolve(null);
      return;
    }

    if (priority === 'bot') {
      removeQueuedHints();
      cancelActiveHintForBot();
    } else {
      removeQueuedHints();
    }

    const request: QueuedMoveRequest = {
      cancelled: false,
      fen,
      moveTimeMs: options.moveTimeMs ?? (priority === 'hint' ? 220 : 180),
      options,
      priority,
      resolve,
    };

    if (priority === 'bot') {
      requestQueue.unshift(request);
    } else {
      requestQueue.push(request);
    }

    processQueue();
  });
}

export function stopStockfishEngine() {
  outputSubscription?.remove();
  errorSubscription?.remove();
  outputSubscription = undefined;
  errorSubscription = undefined;
  listenersReady = false;

  activeRequest?.resolve(null);
  activeRequest = null;
  requestQueue.forEach(request => request.resolve(null));
  requestQueue = [];

  const nativeModule = getStockfishModule();

  if (nativeModule && isRunning) {
    nativeModule.stopStockfish();
  }

  isRunning = false;
  lastEngineConfigKey = null;
}

export function useStockfishEngine(): {
  isStockfishAvailable: boolean;
  requestBestMove: (
    fen: string,
    options?: StockfishRequestOptions,
  ) => Promise<string | null>;
} {
  const [isStockfishAvailable, setIsStockfishAvailable] = useState(
    hasStockfishEngine(),
  );

  useEffect(() => {
    setIsStockfishAvailable(warmUpStockfish());
  }, []);

  const requestBestMove = useCallback(
    (fen: string, options: StockfishRequestOptions = {}) =>
      requestStockfishMove(fen, options),
    [],
  );

  return { isStockfishAvailable, requestBestMove };
}
