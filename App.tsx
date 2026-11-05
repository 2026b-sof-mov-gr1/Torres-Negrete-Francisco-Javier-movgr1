/**
 * Sample React Native App
 * https://github.com/facebook/react-native
 *
 * @format
 */

import { StatusBar, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useResources } from './src/res';

function App() {
  return (
    <SafeAreaProvider>
      <StatusBar hidden />
      <Pantalla />
    </SafeAreaProvider>
  );
}

function Pantalla() {
  const res = useResources();

  return (
    <View style={[styles.main, { backgroundColor: res.fondo }]}>
      <Text style={{ color: res.texto }}>{res.saludo}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  main: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
});

export default App;