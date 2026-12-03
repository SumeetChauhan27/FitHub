import React from "react";
import { StatusBar } from "expo-status-bar";
import { FitHubApp } from "./src/screens/FitHubApp";

export default function App() {
  return (
    <>
      <StatusBar style="light" />
      <FitHubApp />
    </>
  );
}
