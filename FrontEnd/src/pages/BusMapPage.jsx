import { useState, useEffect, useCallback } from 'react';
import { MapPin, LocateFixed, Bus, X, Menu, AlertTriangle } from 'lucide-react';
import GoongBusMap, { colorPalette } from '../components/GoongBusMap.jsx';
import GoongMapStyleControl from '../components/GoongMapStyleControl.jsx';
import MyLocationControl from '../components/MyLocationControl.jsx';
import { searchLocation, calculateBusRoute } from '../lib/api.js';
import '../styles/BusMapPage.css';

export default function BusMapPage() {
  // UI states
  const [openModal, setOpenModal] = useState(
    typeof window !== 'undefined' ? window.innerWidth >= 960 : true
  );

  // Search states
  const [originSearchInput, setOriginSearchInput] = useState('');
  const [destinationSearchInput, setDestinationSearchInput] = useState('');

  const [selectedOrigin, setSelectedOrigin] = useState(null);
  const [selectedDestination, setSelectedDestination] = useState(null);

  const [debounceOrigin, setDebounceOrigin] = useState('');
  const [debounceDestination, setDebounceDestination] = useState('');

  const [filteredOrigins, setFilteredOrigins] = useState([]);
  const [filteredDestinations, setFilteredDestinations] = useState([]);

  const [showOriginDropdown, setShowOriginDropdown] = useState(false);
  const [showDestinationDropdown, setShowDestinationDropdown] = useState(false);

  const [isSearchingOrigin, setIsSearchingOrigin] = useState(false);
  const [isSearchingDestination, setIsSearchingDestination] = useState(false);
  const [isSearchingRoute, setIsSearchingRoute] = useState(false);

  // Route states
  const [bus_coords, setBus_coords] = useState([]);
  const [walk_coords, setWalk_coords] = useState([]);
  const [totalFare, setTotalFare] = useState(null);
  const [WorstCaseDuration, setWorstCaseDuration] = useState(null);
  const [BestCaseDuration, setBestCaseDuration] = useState(null);
  const [transfers, setTransfers] = useState(null);
  const [specialStopsName, setSpectialStopsName] = useState([]);
  const [unique_nameRoutes, setUnique_nameRoutes] = useState([]);
  const [unique_busNumbers, setUnique_busNumbers] = useState([]);
  const [maxWalkingDistance, setMaxWalkingDistance] = useState('400');

  const [errorMessage, setErrorMessage] = useState('');
  const [mapStyle, setMapStyle] = useState('goong_map_web');
  const [userLocation, setUserLocation] = useState(null);

  // Handle origin input change
  const handleOriginChange = (e) => {
    const value = e.target.value;
    setOriginSearchInput(value);
    setDebounceOrigin(value);
    setIsSearchingOrigin(false);

    if (!value.trim()) {
      setShowOriginDropdown(false);
      setFilteredOrigins([]);
    }
  };

  // Handle destination input change
  const handleDestinationChange = (e) => {
    const value = e.target.value;
    setDestinationSearchInput(value);
    setDebounceDestination(value);
    setIsSearchingDestination(false);

    if (!value.trim()) {
      setShowDestinationDropdown(false);
      setFilteredDestinations([]);
    }
  };

  useEffect(() => {
    if (userLocation) {
      const nameCoord = `${userLocation.lat}, ${userLocation.lon}`;
      setSelectedOrigin({
        name: nameCoord,
        lat: userLocation.lat,
        lon: userLocation.lon,
      });
      setOriginSearchInput(nameCoord);
      setIsSearchingOrigin(true);
      setOpenModal(true);
    }
  }, [userLocation]);

  // Debounce search for origin
  useEffect(() => {
    if (isSearchingOrigin || !debounceOrigin.trim()) return;

    const timer = setTimeout(async () => {
      try {
        const data = await searchLocation(debounceOrigin);
        setFilteredOrigins(data);
        setShowOriginDropdown(true);
        setErrorMessage(data.length === 0 ? 'Không tìm thấy kết quả' : '');
      } catch (err) {
        console.error('Search API Error:', err);
        setErrorMessage(err?.message || 'Lỗi khi tìm kiếm');
      }
    }, 500);

    return () => clearTimeout(timer);
  }, [debounceOrigin, isSearchingOrigin]);

  // Debounce search for destination
  useEffect(() => {
    if (isSearchingDestination || !debounceDestination.trim()) return;

    const timer = setTimeout(async () => {
      try {
        const data = await searchLocation(debounceDestination);
        setFilteredDestinations(data);
        setShowDestinationDropdown(true);
        setErrorMessage(data.length === 0 ? 'Không tìm thấy kết quả' : '');
      } catch (err) {
        console.error('Search API Error:', err);
        setErrorMessage(err?.message || 'Lỗi khi tìm kiếm');
      }
    }, 500);

    return () => clearTimeout(timer);
  }, [debounceDestination, isSearchingDestination]);

  const resetResults = () => {
    setTotalFare(null);
    setBestCaseDuration(null);
    setWorstCaseDuration(null);
    setTransfers(null);
    setSpectialStopsName([]);
    setUnique_nameRoutes([]);
    setUnique_busNumbers([]);
    setWalk_coords([]);
    setBus_coords([]);
  };

  // Handle origin selection
  const handleOriginSelect = (loc) => {
    const pos = loc.position;
    setSelectedOrigin({
      name: loc.address.freeformAddress,
      lat: pos.lat,
      lon: pos.lon,
    });
    setOriginSearchInput(loc.address.freeformAddress);
    setShowOriginDropdown(false);
    setFilteredOrigins([]);
    setIsSearchingOrigin(true);
    resetResults();
  };

  // Handle destination selection
  const handleDestinationSelect = (loc) => {
    const pos = loc.position;
    setSelectedDestination({
      name: loc.address.freeformAddress,
      lat: pos.lat,
      lon: pos.lon,
    });
    setDestinationSearchInput(loc.address.freeformAddress);
    setShowDestinationDropdown(false);
    setFilteredDestinations([]);
    setIsSearchingDestination(true);
    resetResults();
  };

  // Handle walking distance change
  const handleWalkingDistanceChange = (e) => {
    setMaxWalkingDistance(e.target.value);
  };

  // Search bus route
  const handleSearch = useCallback(async () => {
    if (!selectedOrigin || !selectedDestination) {
      setErrorMessage('Vui lòng chọn điểm đi và điểm đến');
      return;
    }

    try {
      setIsSearchingRoute(true);
      setErrorMessage('');
      resetResults();

      const walkingDistance = maxWalkingDistance === '' ? null : Number(maxWalkingDistance);

      const data = await calculateBusRoute(
        { lat: selectedOrigin.lat, lon: selectedOrigin.lon },
        { lat: selectedDestination.lat, lon: selectedDestination.lon },
        walkingDistance
      );

      setTotalFare(data.fare_vnd);
      setBestCaseDuration(data.best_case_min);
      setWorstCaseDuration(data.worst_case_min);
      setTransfers(data.transfers);
      setSpectialStopsName(data.specialStopsName || []);
      setUnique_nameRoutes(data.unique_nameRoutes || []);
      setUnique_busNumbers(data.unique_BusNumbers || []);
      setWalk_coords(data.walk_coords);
      setBus_coords(data.BusRoute_coords || []);

      setIsSearchingRoute(false);
    } catch (err) {
      console.error('Route API Error:', err);
      setErrorMessage(err?.message || 'Không thể tìm tuyến xe buýt');
      setIsSearchingRoute(false);
    }
  }, [selectedOrigin, selectedDestination, maxWalkingDistance]);

  const hasResult = BestCaseDuration && WorstCaseDuration;

  return (
    <div className="bmp-root">
      {/* Open Sidebar Button (Mobile only) */}
      {!openModal && (
        <button
          className="bmp-fab"
          onClick={() => setOpenModal(true)}
          aria-label="Mở bảng tìm tuyến"
        >
          <Menu size={20} />
        </button>
      )}

      {/* Map Container */}
      <div className="bmp-map-container">
        <GoongBusMap
          origin={selectedOrigin}
          destination={selectedDestination}
          walk_coords={walk_coords}
          bus_coords={bus_coords}
          style={mapStyle}
          userLocation={userLocation}
        />
        <MyLocationControl
          onLocationFound={(location) => {
            setUserLocation(location);
          }}
        />
        <GoongMapStyleControl currentStyle={mapStyle} onStyleChange={setMapStyle} />
      </div>

      {/* Sidebar */}
      <div className={`bmp-sidebar ${openModal ? 'open' : 'closed'}`}>
        <div className="bmp-sidebar-header">
          <div className="bmp-wordmark">
            <span className="bmp-wordmark-mark">TUYẾN</span>
            <span className="bmp-wordmark-sub">Tìm tuyến xe buýt</span>
          </div>
          <button
            className="bmp-toggle-btn"
            onClick={() => setOpenModal(!openModal)}
            aria-label={openModal ? 'Đóng bảng' : 'Mở bảng'}
          >
            {openModal ? <X size={18} /> : <Bus size={18} />}
          </button>
        </div>

        {openModal && (
          <div className="bmp-sidebar-content">
            {errorMessage && (
              <div className="bmp-alert">
                <AlertTriangle size={16} />
                <span>{errorMessage}</span>
              </div>
            )}

            {/* Origin Input */}
            <div className="bmp-search-box">
              <div className="bmp-input-wrap">
                <LocateFixed size={17} className="bmp-input-icon origin" />
                <input
                  className="bmp-input"
                  type="text"
                  placeholder="Bạn đang ở đâu?"
                  value={originSearchInput}
                  onChange={handleOriginChange}
                  onFocus={() => {
                    if (originSearchInput && !isSearchingOrigin) {
                      setShowOriginDropdown(true);
                    }
                  }}
                  onBlur={() => {
                    setTimeout(() => setShowOriginDropdown(false), 200);
                  }}
                />
              </div>
              {showOriginDropdown && filteredOrigins.length > 0 && (
                <div className="bmp-dropdown">
                  {filteredOrigins.map((loc, i) => (
                    <button
                      key={i}
                      type="button"
                      className="bmp-dropdown-item"
                      onMouseDown={(e) => {
                        e.preventDefault();
                        handleOriginSelect(loc);
                      }}
                    >
                      <MapPin size={16} className="bmp-dropdown-icon origin" />
                      <span className="bmp-dropdown-text">
                        <span className="bmp-dropdown-primary">{loc.address.freeformAddress}</span>
                        <span className="bmp-dropdown-secondary">{loc.poi?.name || 'Địa điểm'}</span>
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Destination Input */}
            <div className="bmp-search-box">
              <div className="bmp-input-wrap">
                <MapPin size={17} className="bmp-input-icon destination" />
                <input
                  className="bmp-input"
                  type="text"
                  placeholder="Bạn muốn đi đâu?"
                  value={destinationSearchInput}
                  onChange={handleDestinationChange}
                  onFocus={() => {
                    if (destinationSearchInput && !isSearchingDestination) {
                      setShowDestinationDropdown(true);
                    }
                  }}
                  onBlur={() => {
                    setTimeout(() => setShowDestinationDropdown(false), 200);
                  }}
                />
              </div>
              {showDestinationDropdown && filteredDestinations.length > 0 && (
                <div className="bmp-dropdown">
                  {filteredDestinations.map((loc, i) => (
                    <button
                      key={i}
                      type="button"
                      className="bmp-dropdown-item"
                      onMouseDown={(e) => {
                        e.preventDefault();
                        handleDestinationSelect(loc);
                      }}
                    >
                      <MapPin size={16} className="bmp-dropdown-icon destination" />
                      <span className="bmp-dropdown-text">
                        <span className="bmp-dropdown-primary">{loc.address.freeformAddress}</span>
                        <span className="bmp-dropdown-secondary">{loc.poi?.name || 'Địa điểm'}</span>
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Max Walking Distance */}
            <label className="bmp-field-label" htmlFor="walk-distance">
              Khoảng cách đi bộ tối đa
            </label>
            <div className="bmp-input-wrap bmp-walk-input">
              <input
                id="walk-distance"
                className="bmp-input"
                type="number"
                min={50}
                max={2000}
                step={50}
                value={maxWalkingDistance}
                onChange={handleWalkingDistanceChange}
              />
              <span className="bmp-input-suffix">m</span>
            </div>

            {/* Search Button */}
            <button
              className="bmp-search-btn"
              disabled={!isSearchingDestination || !isSearchingOrigin || isSearchingRoute}
              onClick={handleSearch}
            >
              <Bus size={18} />
              {isSearchingRoute ? 'Đang tìm...' : 'Tìm Tuyến Xe Buýt'}
            </button>

            {/* Results — ticket-stub styled card */}
            {hasResult && (
              <div className="bmp-ticket">
                <div className="bmp-ticket-notch bmp-ticket-notch-left" />
                <div className="bmp-ticket-notch bmp-ticket-notch-right" />

                <div className="bmp-ticket-head">Kết quả tốt nhất</div>

                <div className="bmp-ticket-row">
                  <span className="bmp-ticket-label">Thời gian</span>
                  <span className="bmp-ticket-value">
                    {BestCaseDuration}–{WorstCaseDuration} <span className="bmp-unit">phút</span>
                  </span>
                </div>
                <div className="bmp-ticket-row">
                  <span className="bmp-ticket-label">Tổng tiền</span>
                  <span className="bmp-ticket-value">
                    {totalFare?.toLocaleString()} <span className="bmp-unit">₫</span>
                  </span>
                </div>
                <div className="bmp-ticket-row">
                  <span className="bmp-ticket-label">Số tuyến</span>
                  <span className="bmp-ticket-value">{transfers}</span>
                </div>

                {specialStopsName && specialStopsName.length > 0 && (
                  <div className="bmp-ticket-block">
                    <div className="bmp-ticket-subhead">Trạm dừng cần lưu ý</div>
                    {specialStopsName.map((name, idx) => (
                      <div className="bmp-ticket-note" key={idx}>
                        {name}
                      </div>
                    ))}
                  </div>
                )}

                {unique_busNumbers.length > 0 && (
                  <div className="bmp-ticket-perforation">
                    <div className="bmp-ticket-subhead">Tuyến xe buýt</div>
                    {(() => {
                      let k = 0; // counter for non-walk routes only
                      return unique_busNumbers.map((busNum, i) => {
                        if (busNum === 'walk') return null;
                        const color = colorPalette[k % colorPalette.length];
                        k++;
                        const routeName = (unique_nameRoutes[i] || '')
                          .replace(/ - /g, ' → ')
                          .replace(/ -> /g, ' → ');

                        return (
                          <div className="bmp-route-line" key={i}>
                            <span className="bmp-route-badge" style={{ background: color }}>
                              {busNum}
                            </span>
                            <span className="bmp-route-name">{routeName}</span>
                          </div>
                        );
                      });
                    })()}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
