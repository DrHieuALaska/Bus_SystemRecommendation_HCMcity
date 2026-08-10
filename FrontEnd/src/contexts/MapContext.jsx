import React, { createContext, useContext, useRef, useCallback } from 'react';

// Lightweight registry so any component in the tree can reach the live
// Goong map instance (e.g. to fly to a marker) without prop-drilling.
const MapContext = createContext(null);

export function MapProvider({ children }) {
  const mapRef = useRef(null);

  const registerMap = useCallback((mapInstance) => {
    mapRef.current = mapInstance;
  }, []);

  const getMap = useCallback(() => mapRef.current, []);

  return (
    <MapContext.Provider value={{ registerMap, getMap }}>
      {children}
    </MapContext.Provider>
  );
}

export function useMapContext() {
  return useContext(MapContext);
}
