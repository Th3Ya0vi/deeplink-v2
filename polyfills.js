import "react-native-get-random-values";
import "react-native-url-polyfill/auto";
import { Buffer } from 'buffer';

// Global polyfill for Buffer
global.Buffer = global.Buffer || Buffer;
