import React from 'react';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AppStateProvider, useAppState } from './src/state/AppState';
import HomeScreen from './src/screens/HomeScreen';
import ConnectScreen from './src/screens/ConnectScreen';
import ScanScreen from './src/screens/ScanScreen';
import ClaimScreen from './src/screens/ClaimScreen';
import ReportScreen from './src/screens/ReportScreen';
import HistoryScreen from './src/screens/HistoryScreen';
import SettingsScreen from './src/screens/SettingsScreen';

const SCREENS = {
  home: HomeScreen,
  connect: ConnectScreen,
  scan: ScanScreen,
  claim: ClaimScreen,
  report: ReportScreen,
  history: HistoryScreen,
  settings: SettingsScreen,
};

function Router() {
  const { route, lang } = useAppState();
  const S = SCREENS[route];
  return <S key={`${route}-${lang}`} />;
}

export default function App() {
  return (
    <SafeAreaProvider>
      <AppStateProvider>
        <StatusBar style="dark" />
        <Router />
      </AppStateProvider>
    </SafeAreaProvider>
  );
}
