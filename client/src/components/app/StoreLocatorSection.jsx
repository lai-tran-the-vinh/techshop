import React, { useEffect, useMemo, useRef, useState } from 'react';
import maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { useQuery } from '@tanstack/react-query';
import {
  HiArrowUpRight,
  HiCheck,
  HiOutlineArrowsPointingOut,
  HiOutlineClipboardDocument,
  HiOutlineMagnifyingGlass,
  HiOutlineMapPin,
  HiOutlineXMark,
} from 'react-icons/hi2';
import { useAppContext } from '@/contexts';
import Branchs from '@/services/branches';
import { queryKeys, STALE_TIME } from '@/lib/queryClient';

const GEOAPIFY_PUBLIC_KEY = import.meta.env.VITE_REACT_APP_GEOAPIFY_PUBLIC_KEY;

const SATELLITE_HYBRID_STYLE = {
  version: 8,
  sources: {
    'esri-satellite': {
      type: 'raster',
      tiles: [
        'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
      ],
      tileSize: 256,
      maxzoom: 18,
    },
    'esri-roads': {
      type: 'raster',
      tiles: [
        'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Transportation/MapServer/tile/{z}/{y}/{x}',
      ],
      tileSize: 256,
      maxzoom: 18,
    },
    'esri-labels': {
      type: 'raster',
      tiles: [
        'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}',
      ],
      tileSize: 256,
      maxzoom: 18,
    },
  },
  layers: [
    { id: 'satellite', type: 'raster', source: 'esri-satellite' },
    {
      id: 'roads',
      type: 'raster',
      source: 'esri-roads',
      paint: { 'raster-opacity': 0.85 },
    },
    { id: 'labels', type: 'raster', source: 'esri-labels' },
  ],
};

const STREET_MAP_STYLE = GEOAPIFY_PUBLIC_KEY
  ? `https://maps.geoapify.com/v1/styles/osm-bright/style.json?apiKey=${GEOAPIFY_PUBLIC_KEY}`
  : {
      version: 8,
      sources: {
        osm: {
          type: 'raster',
          tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],
          tileSize: 256,
          maxzoom: 19,
        },
      },
      layers: [{ id: 'osm', type: 'raster', source: 'osm' }],
    };

const getBranchCoords = (branch) => {
  const coords = branch?.location?.coordinates;
  if (!Array.isArray(coords) || coords.length !== 2) return null;
  const lng = Number(coords[0]);
  const lat = Number(coords[1]);
  if (!Number.isFinite(lng) || !Number.isFinite(lat)) return null;
  if (Math.abs(lng) > 180 || Math.abs(lat) > 90) return null;
  return [lng, lat];
};

const calcDistanceKm = (fromLngLat, toLngLat) => {
  if (!fromLngLat || !toLngLat) return null;
  const toRad = (deg) => (deg * Math.PI) / 180;
  const [lng1, lat1] = fromLngLat;
  const [lng2, lat2] = toLngLat;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
};

const formatDistance = (km) => {
  if (km == null) return '';
  if (km < 1) return `${Math.round(km * 1000)} m`;
  if (km < 10) return `${km.toFixed(1).replace('.', ',')} km`;
  return `${Math.round(km).toLocaleString('vi-VN')} km`;
};

const formatPhone = (phone = '') => {
  const digits = String(phone).replace(/\D/g, '');
  if (digits.length === 10 || digits.length === 11) {
    return `${digits.slice(0, 4)} ${digits.slice(4, 7)} ${digits.slice(7)}`;
  }
  return phone;
};

const openGoogleMapsDirection = (branch, knownUserCoords = null) => {
  const coords = getBranchCoords(branch);
  const destination = coords
    ? `${coords[1]},${coords[0]}`
    : encodeURIComponent(`${branch?.name || ''}, ${branch?.address || ''}`);

  if (knownUserCoords) {
    const origin = `${knownUserCoords[1]},${knownUserCoords[0]}`;
    window.open(
      `https://www.google.com/maps/dir/?api=1&origin=${origin}&destination=${destination}`,
      '_blank',
      'noopener,noreferrer',
    );
    return;
  }

  const openWithoutOrigin = () => {
    window.open(
      `https://www.google.com/maps/dir/?api=1&destination=${destination}`,
      '_blank',
      'noopener,noreferrer',
    );
  };

  if (navigator.geolocation) {
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const origin = `${position.coords.latitude},${position.coords.longitude}`;
        window.open(
          `https://www.google.com/maps/dir/?api=1&origin=${origin}&destination=${destination}`,
          '_blank',
          'noopener,noreferrer',
        );
      },
      () => openWithoutOrigin(),
      { timeout: 4000 },
    );
  } else {
    openWithoutOrigin();
  }
};

const createPinSvg = (isSelected) => {
  const fill = isSelected ? '#cb1c22' : '#1f2937';
  const size = isSelected ? 36 : 28;
  return `
    <svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" style="display:block;filter:drop-shadow(0 3px 6px rgba(0,0,0,0.38));">
      <path d="M12 2C7.58 2 4 5.58 4 10C4 15.25 12 22 12 22C12 22 20 15.25 20 10C20 5.58 16.42 2 12 2Z" fill="${fill}" stroke="#ffffff" stroke-width="1.6"/>
      <circle cx="12" cy="10" r="3" fill="#ffffff"/>
    </svg>
  `;
};

function StoreLocatorSection() {
  const { message } = useAppContext();
  const mapContainerRef = useRef(null);
  const mapRef = useRef(null);
  const markersRef = useRef([]);
  const userMarkerRef = useRef(null);
  const isFirstStyleMountRef = useRef(true);

  const [selectedId, setSelectedId] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [mapMode, setMapMode] = useState('satellite');
  const [is3D, setIs3D] = useState(false);
  const [userCoords, setUserCoords] = useState(null);
  const [locating, setLocating] = useState(false);
  const [copiedId, setCopiedId] = useState(null);

  const isStoreOpenNow = useMemo(() => {
    const now = new Date();
    const minutes = now.getHours() * 60 + now.getMinutes();
    return minutes >= 8 * 60 && minutes < 21 * 60 + 30;
  }, []);

  const { data: branches = [] } = useQuery({
    queryKey: queryKeys.branches,
    queryFn: async () => {
      const res = await Branchs.getAll();
      return res?.data?.data || [];
    },
    staleTime: STALE_TIME.BRANCHES,
  });

  const activeBranches = useMemo(
    () => (Array.isArray(branches) ? branches : []),
    [branches],
  );

  const enrichedBranches = useMemo(() => {
    const list = activeBranches.map((branch) => {
      const coords = getBranchCoords(branch);
      const distanceKm = userCoords ? calcDistanceKm(userCoords, coords) : null;
      return { branch, coords, distanceKm };
    });

    if (userCoords) {
      list.sort((a, b) => {
        if (a.distanceKm == null && b.distanceKm == null) return 0;
        if (a.distanceKm == null) return 1;
        if (b.distanceKm == null) return -1;
        return a.distanceKm - b.distanceKm;
      });
    }
    return list;
  }, [activeBranches, userCoords]);

  const filteredBranches = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return enrichedBranches;
    return enrichedBranches.filter(
      ({ branch }) =>
        branch.name?.toLowerCase().includes(q) ||
        branch.address?.toLowerCase().includes(q) ||
        branch.phone?.toLowerCase().includes(q),
    );
  }, [enrichedBranches, searchTerm]);

  const activeEntry = useMemo(() => {
    if (!enrichedBranches.length) return null;
    return (
      enrichedBranches.find(
        ({ branch }) => (branch._id || branch.name) === selectedId,
      ) || enrichedBranches[0]
    );
  }, [enrichedBranches, selectedId]);

  const activeBranch = activeEntry?.branch || null;
  const activeKey = activeBranch ? activeBranch._id || activeBranch.name : null;

  const validBranchPoints = useMemo(
    () => enrichedBranches.filter((item) => item.coords !== null),
    [enrichedBranches],
  );

  const hasMap = validBranchPoints.length > 0;
  const showSearch = activeBranches.length >= 4;

  // Initialize Hybrid Satellite MapLibre instance + ResizeObserver safeguard
  useEffect(() => {
    const container = mapContainerRef.current;
    if (!hasMap || !container) return;

    if (mapRef.current && mapRef.current.getContainer() === container) {
      mapRef.current.resize();
      return;
    }

    if (mapRef.current) {
      mapRef.current.remove();
      mapRef.current = null;
    }

    const initialCenter = validBranchPoints[0].coords;
    isFirstStyleMountRef.current = true;

    const map = new maplibregl.Map({
      container,
      style: SATELLITE_HYBRID_STYLE,
      center: initialCenter,
      zoom: 16,
      maxZoom: 18,
      pitch: 0,
      scrollZoom: true,
      attributionControl: false,
    });

    map.addControl(
      new maplibregl.NavigationControl({ showCompass: false }),
      'bottom-right',
    );

    const resizeObserver = new ResizeObserver(() => {
      map.resize();
    });
    resizeObserver.observe(container);

    mapRef.current = map;

    return () => {
      resizeObserver.disconnect();
      markersRef.current.forEach((m) => m.remove());
      markersRef.current = [];
      userMarkerRef.current?.remove();
      userMarkerRef.current = null;
      map.remove();
      mapRef.current = null;
    };
  }, [hasMap]);

  // Switch between Satellite & Street Map
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (isFirstStyleMountRef.current) {
      isFirstStyleMountRef.current = false;
      return;
    }
    map.setStyle(
      mapMode === 'satellite' ? SATELLITE_HYBRID_STYLE : STREET_MAP_STYLE,
    );
  }, [mapMode]);

  // Smooth 2D / 3D aerial tilt toggle
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    map.easeTo({
      pitch: is3D ? 48 : 0,
      bearing: is3D ? -15 : 0,
      duration: 500,
    });
  }, [is3D]);

  // Render crisp teardrop store markers
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !hasMap) return;

    markersRef.current.forEach((m) => m.remove());
    markersRef.current = [];

    validBranchPoints.forEach(({ branch, coords }) => {
      const key = branch._id || branch.name;
      const isSelected = key === activeKey;

      const el = document.createElement('button');
      el.type = 'button';
      el.className = `ts-map-marker ${isSelected ? 'is-active' : ''}`;
      el.setAttribute('aria-label', branch.name || 'Chi nhánh TechShop');

      if (isSelected) {
        const tag = document.createElement('span');
        tag.className = 'ts-map-marker-tag';
        tag.textContent = branch.name || '';
        el.appendChild(tag);
      }

      const iconWrap = document.createElement('span');
      iconWrap.className = 'ts-map-marker-svg';
      iconWrap.innerHTML = createPinSvg(isSelected);
      el.appendChild(iconWrap);

      el.addEventListener('click', (e) => {
        e.stopPropagation();
        setSelectedId(key);
      });

      const marker = new maplibregl.Marker({ element: el, anchor: 'bottom' })
        .setLngLat(coords)
        .addTo(map);

      markersRef.current.push(marker);
    });
  }, [validBranchPoints, activeKey, hasMap]);

  // Show clean blue GPS dot when user locates themselves
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !userCoords) return;

    userMarkerRef.current?.remove();
    const dot = document.createElement('div');
    dot.className = 'ts-map-user-dot';
    dot.title = 'Vị trí của bạn';

    userMarkerRef.current = new maplibregl.Marker({
      element: dot,
      anchor: 'center',
    })
      .setLngLat(userCoords)
      .addTo(map);
  }, [userCoords]);

  // Fly smoothly centered directly inside the map viewport
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !activeEntry?.coords) return;

    map.flyTo({
      center: activeEntry.coords,
      zoom: 16,
      duration: 800,
      essential: true,
    });
  }, [activeKey]);

  const handleFindNearest = () => {
    if (!navigator.geolocation) {
      message?.warning('Trình duyệt không hỗ trợ định vị vị trí.');
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const coords = [position.coords.longitude, position.coords.latitude];
        setUserCoords(coords);
        setLocating(false);

        const nearest = activeBranches
          .map((b) => ({
            branch: b,
            dist: calcDistanceKm(coords, getBranchCoords(b)),
          }))
          .filter((item) => item.dist !== null)
          .sort((a, b) => a.dist - b.dist)[0];

        if (nearest) {
          setSelectedId(nearest.branch._id || nearest.branch.name);
        }
      },
      () => {
        setLocating(false);
        message?.warning(
          'Không thể lấy vị trí hiện tại. Vui lòng cho phép quyền định vị.',
        );
      },
      { timeout: 6000 },
    );
  };

  const handleFitAllBranches = () => {
    const map = mapRef.current;
    if (!map || validBranchPoints.length < 2) return;

    const bounds = new maplibregl.LngLatBounds(
      validBranchPoints[0].coords,
      validBranchPoints[0].coords,
    );
    validBranchPoints.forEach(({ coords }) => bounds.extend(coords));
    if (userCoords) bounds.extend(userCoords);

    map.fitBounds(bounds, {
      padding: { top: 68, bottom: 64, left: 64, right: 64 },
      maxZoom: 14,
      duration: 850,
    });
  };

  const handleCopyAddress = (e, branch) => {
    e.stopPropagation();
    const text = [branch.name, branch.address].filter(Boolean).join(' - ');
    if (!text) return;
    navigator.clipboard?.writeText(text);
    const key = branch._id || branch.name;
    setCopiedId(key);
    setTimeout(() => {
      setCopiedId((prev) => (prev === key ? null : prev));
    }, 1800);
  };

  if (activeBranches.length === 0) return null;

  return (
    <section className="w-full pb-[22px]">
      <div className="ts-store-stage">
        {/* Card-Level Header — Matches PreviewListProducts Category Sections */}
        <div className="ts-store-top-header">
          <h2 className="m-0! text-[19px]! sm:text-[21px]! lg:text-[24px]! font-semibold! tracking-[-0.015em]! text-[#111827]! leading-snug!">
            Hệ thống cửa hàng
          </h2>

          <div className="flex items-center gap-[10px] shrink-0">
            <span className="hidden sm:inline text-[13px] text-[#6b7280] tabular-nums">
              08:00 – 21:30 · {activeBranches.length} chi nhánh
            </span>
            <span
              className="hidden sm:inline text-[#d1d5db]"
              aria-hidden="true"
            >
              |
            </span>
            <button
              type="button"
              onClick={handleFindNearest}
              disabled={locating}
              className={`ts-store-near-link ${userCoords ? 'is-located' : ''}`}
              title="Tìm chi nhánh gần vị trí của bạn nhất"
            >
              <HiOutlineMapPin size={15} />
              <span>{locating ? 'Đang tìm...' : 'Tìm gần tôi'}</span>
            </button>
          </div>
        </div>

        {/* Split Content Body — ~28% Store List : ~72% Hybrid Satellite Map */}
        <div className={`ts-store-body ${hasMap ? 'has-map' : ''}`}>
          {/* Left ~28% Flat Store Directory */}
          <aside className="ts-store-sidebar">
            {/* Only appear when store network expands to 4+ branches */}
            {showSearch && (
              <div className="px-[16px] sm:px-[22px] py-[12px] border-b border-[#f0f2f5] shrink-0">
                <div className="ts-store-search-box">
                  <HiOutlineMagnifyingGlass
                    size={15}
                    className="text-[#6b7280] shrink-0"
                  />
                  <input
                    type="text"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    placeholder="Tìm chi nhánh, quận huyện..."
                    className="ts-store-search-input"
                  />
                  {searchTerm && (
                    <button
                      type="button"
                      aria-label="Xóa tìm kiếm"
                      onClick={() => setSearchTerm('')}
                      className="ts-store-search-clear"
                    >
                      <HiOutlineXMark size={14} />
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* Flush Hairline Store Rows */}
            <div className="ts-store-list">
              {filteredBranches.length > 0 ? (
                filteredBranches.map(({ branch, distanceKm }, index) => {
                  const key = branch._id || branch.name;
                  const isSelected = key === activeKey;
                  const isCopied = copiedId === key;

                  return (
                    <div
                      key={key || index}
                      role="button"
                      tabIndex={0}
                      onClick={() => setSelectedId(key)}
                      onKeyDown={(e) => e.key === 'Enter' && setSelectedId(key)}
                      className={`ts-store-row ${isSelected ? 'is-active' : ''}`}
                    >
                      <div className="flex items-baseline justify-between gap-[10px]">
                        <h3
                          className={`m-0! text-[15px]! leading-snug! truncate ${
                            isSelected
                              ? 'font-semibold! text-[#111827]!'
                              : 'font-medium! text-[#1f2937]!'
                          }`}
                        >
                          {branch.name}
                        </h3>

                        {distanceKm !== null && (
                          <span
                            className={`shrink-0 text-[12px] font-medium tabular-nums ${
                              isSelected ? 'text-[#cb1c22]' : 'text-[#6b7280]'
                            }`}
                          >
                            {formatDistance(distanceKm)}
                          </span>
                        )}
                      </div>

                      {branch.address && (
                        <p
                          className={`m-0 mt-[4px] text-[13px] leading-snug ${
                            isSelected ? 'text-[#4b5563]' : 'text-[#6b7280]'
                          }`}
                        >
                          {branch.address}
                        </p>
                      )}

                      <div className="mt-[12px] flex items-center justify-between gap-[10px]">
                        <div className="flex items-center gap-[4px] min-w-0">
                          {branch.phone && (
                            <a
                              href={`tel:${branch.phone}`}
                              onClick={(e) => e.stopPropagation()}
                              className="ts-store-phone-link"
                              title={`Gọi ${branch.phone}`}
                            >
                              {formatPhone(branch.phone)}
                            </a>
                          )}

                          {isSelected && branch.address && (
                            <button
                              type="button"
                              onClick={(e) => handleCopyAddress(e, branch)}
                              className="ts-store-copy-btn"
                              title={
                                isCopied
                                  ? 'Đã sao chép địa chỉ'
                                  : 'Sao chép địa chỉ'
                              }
                              aria-label="Sao chép địa chỉ"
                            >
                              {isCopied ? (
                                <HiCheck size={14} className="text-[#16a34a]" />
                              ) : (
                                <HiOutlineClipboardDocument size={14} />
                              )}
                            </button>
                          )}
                        </div>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            openGoogleMapsDirection(branch, userCoords);
                          }}
                          className={
                            isSelected
                              ? 'ts-store-dir-primary'
                              : 'ts-store-dir-subtle'
                          }
                        >
                          <span>Chỉ đường</span>
                          <HiArrowUpRight size={13.5} />
                        </button>
                      </div>
                    </div>
                  );
                })
              ) : (
                <div className="py-[28px] text-center text-[13px] text-[#6b7280]">
                  Không tìm thấy chi nhánh phù hợp
                </div>
              )}
            </div>

            {/* Quiet Single-Line Status Footer */}
            <div className="ts-store-foot">
              <span
                className={`font-medium ${
                  isStoreOpenNow ? 'text-[#15803d]' : 'text-[#6b7280]'
                }`}
              >
                {isStoreOpenNow ? 'Đang mở cửa' : 'Đã đóng cửa'}
              </span>
              <span className="text-[#6b7280]">Nhận máy tại cửa hàng</span>
            </div>
          </aside>

          {/* Right ~72% Panoramic Hybrid Satellite Map */}
          {hasMap && (
            <div className="ts-store-map-canvas">
              <div ref={mapContainerRef} className="w-full h-full" />

              {/* Floating Top-Right Map Toolbar */}
              <div className="ts-map-toolbar">
                <div
                  className="ts-map-segment"
                  role="group"
                  aria-label="Chế độ bản đồ"
                >
                  <button
                    type="button"
                    onClick={() => setMapMode('satellite')}
                    className={`ts-map-segment-btn ${
                      mapMode === 'satellite' ? 'is-active' : ''
                    }`}
                  >
                    Vệ tinh
                  </button>
                  <button
                    type="button"
                    onClick={() => setMapMode('street')}
                    className={`ts-map-segment-btn ${
                      mapMode === 'street' ? 'is-active' : ''
                    }`}
                  >
                    Bản đồ
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => setIs3D((prev) => !prev)}
                  className={`ts-map-tool-btn ${is3D ? 'is-active' : ''}`}
                  title="Chuyển góc nhìn nghiêng 3D"
                >
                  3D
                </button>

                {validBranchPoints.length >= 2 && (
                  <button
                    type="button"
                    onClick={handleFitAllBranches}
                    className="ts-map-tool-btn"
                    title="Thu phóng xem tất cả chi nhánh"
                  >
                    <HiOutlineArrowsPointingOut size={14} />
                    <span className="hidden sm:inline">Tất cả</span>
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

export default StoreLocatorSection;
