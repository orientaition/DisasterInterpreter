import React from "react";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { NavigationContainer } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { AccessibilityProvider } from "./src/context/AccessibilityContext";
import HomeScreen from "./src/screens/HomeScreen";
import DetailScreen from "./src/screens/DetailScreen";
import SettingsScreen from "./src/screens/SettingsScreen";

const Stack = createNativeStackNavigator();

export default function App() {
  return (
    <SafeAreaProvider>
      <AccessibilityProvider>
        <NavigationContainer>
          <Stack.Navigator>
            <Stack.Screen name="Home" component={HomeScreen} options={{ title: "재난통역사" }} />
            <Stack.Screen name="Detail" component={DetailScreen} options={{ title: "재난문자 안내" }} />
            <Stack.Screen name="Settings" component={SettingsScreen} options={{ title: "설정" }} />
          </Stack.Navigator>
        </NavigationContainer>
      </AccessibilityProvider>
    </SafeAreaProvider>
  );
}
