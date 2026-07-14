import { NativeModules } from 'react-native';

type ChessSoundModule = {
  play?: (name: 'capture' | 'check' | 'move') => void;
};

const chessSound = NativeModules.ChessSound as ChessSoundModule | undefined;

function playNativeSound(name: 'capture' | 'check' | 'move') {
  chessSound?.play?.(name);
}

const playCaptureSound = () => playNativeSound('capture');
const playCheckSound = () => playNativeSound('check');
const playMoveSound = () => playNativeSound('move');

export function useChessSounds() {
  return {
    playCaptureSound,
    playCheckSound,
    playMoveSound,
  };
}
