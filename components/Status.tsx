import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { colors } from '../styles/colors';

interface StatusProps {
  type: 'success' | 'warning' | 'info' | 'error';
  message: string;
  details?: string;
}

export default function Status({ type, message, details }: StatusProps) {
  const getStatusStyle = () => {
    switch (type) {
      case 'success':
        return {
          backgroundColor: `${colors.green}15`,
          borderColor: colors.green,
        };
      case 'warning':
        return {
          backgroundColor: `${colors.orange}15`,
          borderColor: colors.orange,
        };
      case 'info':
        return {
          backgroundColor: `${colors.blue}15`,
          borderColor: colors.blue,
        };
      case 'error':
        return {
          backgroundColor: `${colors.orange}15`,
          borderColor: colors.orange,
        };
      default:
        return {
          backgroundColor: colors.gray100,
          borderColor: colors.gray200,
        };
    }
  };

  const getTextColor = () => {
    switch (type) {
      case 'success':
        return colors.green;
      case 'warning':
        return colors.orange;
      case 'info':
        return colors.blue;
      case 'error':
        return colors.orange;
      default:
        return colors.textDefault;
    }
  };

  return (
    <View style={[styles.container, getStatusStyle()]}>
      <Text style={[styles.message, { color: getTextColor() }]}>
        {message}
      </Text>
      {details && (
        <Text style={[styles.details, { color: colors.textMuted }]}>
          {details}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: 12,
    borderRadius: 8,
    borderWidth: 1,
    marginVertical: 8,
  },
  message: {
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 4,
  },
  details: {
    fontSize: 12,
    lineHeight: 16,
  },
});
