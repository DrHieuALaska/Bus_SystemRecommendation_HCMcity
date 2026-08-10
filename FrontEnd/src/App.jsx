import React from 'react';
import { MapProvider } from './contexts/MapContext.jsx';
import BusMapPage from './pages/BusMapPage.jsx';

export default function App() {
  return (
    <MapProvider>
      <BusMapPage />
    </MapProvider>
  );
}
