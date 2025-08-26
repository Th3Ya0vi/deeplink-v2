import { StatusBar } from 'expo-status-bar';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Platform, ScrollView, Text, View, TouchableOpacity, StyleSheet } from 'react-native';
import * as Linking from 'expo-linking';

import {
  PhantomState,
  createPhantomState,
  connect,
  disconnect,
  signMessage,
  signTransaction,
  signAllTransactions,
  handleDeepLink,
} from '../utils/phantom';

export default function App() {
  const [deepLink, setDeepLink] = useState<string>("");
  const [logs, setLogs] = useState<string[]>([]);
  const [phantomState, setPhantomState] = useState<PhantomState>(() => createPhantomState());
  const [processedUrls, setProcessedUrls] = useState<Set<string>>(new Set());
  
  const addLog = useCallback((log: string) => setLogs((logs) => [...logs, "> " + log]), []);
  const clearLog = useCallback(() => setLogs(() => []), []);
  const scrollViewRef = useRef<any>(null);

  useEffect(() => {
    (async () => {
      const initialUrl = await Linking.getInitialURL();
      if (initialUrl) {
        setDeepLink(initialUrl);
      }
    })();
    const subscription = Linking.addEventListener("url", handleDeepLinkEvent);
    return () => {
      subscription.remove();
    };
  }, []);

  const handleDeepLinkEvent = ({ url }: Linking.EventType) => {
    setDeepLink(url);
  };

  // Handle inbound links with deduplication
  useEffect(() => {
    if (!deepLink) return;

    console.log("Handling deeplink:", deepLink);
    
    // Filter out initial Expo URLs without query parameters
    if (deepLink.startsWith('exp://') && !deepLink.includes('?')) {
      console.log("Ignoring initial empty Expo URL");
      return;
    }

    // Prevent processing the same URL multiple times
    if (processedUrls.has(deepLink)) {
      console.log("URL already processed, skipping:", deepLink);
      return;
    }

    // Mark URL as processed
    setProcessedUrls(prev => new Set(prev).add(deepLink));

    const updates = handleDeepLink(deepLink, phantomState, addLog);
    
    if (Object.keys(updates).length > 0) {
      setPhantomState(prev => ({ ...prev, ...updates }));
    }
  }, [deepLink]);

  const handleConnect = async () => {
    try {
      addLog("Connecting to Phantom...");
      await connect(phantomState);
    } catch (error) {
      console.error('Connect error:', error);
      addLog(`Connect error: ${error}`);
    }
  };

  const handleDisconnect = async () => {
    try {
      if (!phantomState.session) {
        addLog("No active session to disconnect");
        return;
      }
      addLog("Disconnecting from Phantom...");
      await disconnect(phantomState);
    } catch (error) {
      console.error('Disconnect error:', error);
      addLog(`Disconnect error: ${error}`);
    }
  };

  const handleSignMessage = async () => {
    try {
      if (!phantomState.session) {
        addLog("Please connect first");
        return;
      }
      const message = "To avoid digital dognappers, sign below to authenticate with CryptoCorgis.";
      addLog("Signing message...");
      await signMessage(phantomState, message);
    } catch (error) {
      console.error('Sign message error:', error);
      addLog(`Sign message error: ${error}`);
    }
  };

  const handleSignTransaction = async () => {
    try {
      if (!phantomState.session) {
        addLog("Please connect first");
        return;
      }
      addLog("Signing transaction...");
      await signTransaction(phantomState);
    } catch (error) {
      console.error('Sign transaction error:', error);
      addLog(`Sign transaction error: ${error}`);
    }
  };

  const handleSignAllTransactions = async () => {
    try {
      if (!phantomState.session) {
        addLog("Please connect first");
        return;
      }
      addLog("Signing multiple transactions...");
      await signAllTransactions(phantomState);
    } catch (error) {
      console.error('Sign all transactions error:', error);
      addLog(`Sign all transactions error: ${error}`);
    }
  };

  const isConnected = !!phantomState.session;

  return (
    <View style={styles.container}>
      <StatusBar style="dark" backgroundColor="#fffdf8" />
      
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.title}>Phantom Deeplink Demo</Text>
        <View style={styles.statusContainer}>
          <View style={[styles.statusIndicator, { backgroundColor: isConnected ? '#2ec08b' : '#bbb9b6' }]} />
          <Text style={styles.statusText}>
            {isConnected ? `Connected (${phantomState.phantomWalletPublicKey?.toString().slice(0, 8)}...)` : 'Not Connected'}
          </Text>
        </View>
      </View>

      {/* Action Buttons */}
      <View style={styles.actionsContainer}>
        <TouchableOpacity
          style={[styles.button, styles.primaryButton, isConnected && styles.disabledButton]}
          onPress={handleConnect}
          disabled={isConnected}
        >
          <Text style={[styles.buttonText, styles.primaryButtonText]}>
            {isConnected ? 'Connected' : 'Connect Wallet'}
          </Text>
        </TouchableOpacity>

        <View style={styles.buttonRow}>
          <TouchableOpacity
            style={[styles.button, styles.secondaryButton, !isConnected && styles.disabledButton]}
            onPress={handleSignMessage}
            disabled={!isConnected}
          >
            <Text style={[styles.buttonText, styles.secondaryButtonText]}>Sign Message</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.button, styles.secondaryButton, !isConnected && styles.disabledButton]}
            onPress={handleSignTransaction}
            disabled={!isConnected}
          >
            <Text style={[styles.buttonText, styles.secondaryButtonText]}>Sign Transaction</Text>
          </TouchableOpacity>
        </View>

        <TouchableOpacity
          style={[styles.button, styles.secondaryButton, !isConnected && styles.disabledButton]}
          onPress={handleSignAllTransactions}
          disabled={!isConnected}
        >
          <Text style={[styles.buttonText, styles.secondaryButtonText]}>Sign All Transactions</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.button, styles.ghostButton, !isConnected && styles.disabledButton]}
          onPress={handleDisconnect}
          disabled={!isConnected}
        >
          <Text style={[styles.buttonText, styles.ghostButtonText]}>Disconnect</Text>
        </TouchableOpacity>
      </View>

      {/* Logs Section */}
      <View style={styles.logsContainer}>
        <View style={styles.logsHeader}>
          <Text style={styles.logsTitle}>Activity Logs</Text>
          <TouchableOpacity style={styles.clearButton} onPress={clearLog}>
            <Text style={styles.clearButtonText}>Clear</Text>
          </TouchableOpacity>
        </View>
        
        <ScrollView
          style={styles.logsScrollView}
          ref={scrollViewRef}
          onContentSizeChange={() => {
            scrollViewRef.current?.scrollToEnd({ animated: true });
          }}
          showsVerticalScrollIndicator={false}
        >
          {logs.length === 0 ? (
            <Text style={styles.emptyLogsText}>No activity yet. Connect your wallet to get started.</Text>
          ) : (
            logs.map((log, i) => (
              <Text key={`log-${i}`} style={styles.logText}>
                {log}
              </Text>
            ))
          )}
        </ScrollView>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fffdf8', // --color-paper
  },
  header: {
    paddingTop: 60,
    paddingHorizontal: 24,
    paddingBottom: 32,
    borderBottomWidth: 1,
    borderBottomColor: '#e8e6e2', // --gray-100
  },
  title: {
    fontSize: 32,
    fontWeight: '700',
    color: '#1c1c1c', // --color-ink
    marginBottom: 16,
    textAlign: 'center',
  },
  statusContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#ffffff', // --bg-surface
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e8e6e2', // --gray-100
  },
  statusIndicator: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: 8,
  },
  statusText: {
    fontSize: 14,
    fontWeight: '500',
    color: '#a4a3a0', // --gray-400
  },
  actionsContainer: {
    padding: 24,
    gap: 16,
  },
  button: {
    paddingVertical: 16,
    paddingHorizontal: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 56,
    borderWidth: 1,
  },
  primaryButton: {
    backgroundColor: '#ab91f2', // --color-brand
    borderColor: '#ab91f2',
  },
  secondaryButton: {
    backgroundColor: '#ffffff',
    borderColor: '#d2d0cc', // --gray-200
  },
  ghostButton: {
    backgroundColor: 'transparent',
    borderColor: '#d2d0cc', // --gray-200
  },
  disabledButton: {
    backgroundColor: '#e8e6e2', // --gray-100
    borderColor: '#e8e6e2',
  },
  buttonRow: {
    flexDirection: 'row',
    gap: 12,
  },
  buttonText: {
    fontSize: 16,
    fontWeight: '600',
    textAlign: 'center',
  },
  primaryButtonText: {
    color: '#ffffff',
  },
  secondaryButtonText: {
    color: '#1c1c1c', // --color-ink
  },
  ghostButtonText: {
    color: '#1c1c1c', // --color-ink
  },
  logsContainer: {
    flex: 1,
    margin: 24,
    backgroundColor: '#ffffff',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#e8e6e2', // --gray-100
    overflow: 'hidden',
  },
  logsHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#e8e6e2', // --gray-100
    backgroundColor: '#ffffff',
  },
  logsTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1c1c1c', // --color-ink
  },
  clearButton: {
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 6,
    backgroundColor: '#e2dffe', // --color-lavender
  },
  clearButtonText: {
    fontSize: 14,
    fontWeight: '500',
    color: '#ab91f2', // --color-brand
  },
  logsScrollView: {
    flex: 1,
    paddingHorizontal: 20,
    paddingVertical: 16,
  },
  emptyLogsText: {
    fontSize: 14,
    color: '#a4a3a0', // --gray-400
    textAlign: 'center',
    fontStyle: 'italic',
    marginTop: 32,
  },
  logText: {
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
    fontSize: 12,
    color: '#1c1c1c', // --color-ink
    marginBottom: 8,
    lineHeight: 18,
  },
});