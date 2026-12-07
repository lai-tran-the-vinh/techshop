import React, { useEffect, useRef, useState } from 'react';
import maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { Spin } from 'antd';
import {
  IoAlertCircleOutline,
  IoLocationOutline,
  IoNavigateOutline,
  IoStorefrontOutline,
} from 'react-icons/io5';
import dayjs from 'dayjs';
import axiosInstance from '@/services/apis';

const GEOAPIFY_PUBLIC_KEY = import.meta.env.VITE_REACT_APP_GEOAPIFY_PUBLIC_KEY;

const TRACKING_STATUS_LABEL = {
  PENDING: 'Chờ xử lý',
  PROCESSING: 'Đang xử lý',
  CONFIRMED: 'Đã xác nhận',
  SHIPPING: 'Đang giao hàng',
  DELIVERED: 'Đã giao hàng',
  CANCELLED: 'Đã hủy',
  RETURNED: 'Đã trả hàng',
};

const fetchRoute = async (startCoords, endCoords) => {
  const [startLng, startLat] = startCoords;
  const [endLng, endLat] = endCoords;

  const isInVietnam = (lng, lat) =>
    lng >= 102.1 && lng <= 109.5 && lat >= 8.5 && lat <= 23.5;

  if (!isInVietnam(startLng, startLat) || !isInVietnam(endLng, endLat)) {
    return null;
  }

  const url = `https://api.geoapify.com/v1/routing?waypoints=${startLat},${startLng}|${endLat},${endLng}&mode=truck&apiKey=${GEOAPIFY_PUBLIC_KEY}`;

  try {
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error('Lỗi khi gọi API chỉ đường');
    }
    const data = await response.json();
    if (data.features && data.features.length > 0) {
      return data.features[0].geometry;
    }
    return null;
  } catch (err) {
    console.error('Lỗi khi lấy dữ liệu chỉ đường (routing):', err);
    return null;
  }
};

const createDotMarkerEl = (bgColor, size = 18) => {
  const el = document.createElement('div');
  el.style.width = `${size}px`;
  el.style.height = `${size}px`;
  el.style.borderRadius = '9999px';
  el.style.backgroundColor = bgColor;
  el.style.border = '3px solid #ffffff';
  el.style.boxShadow = '0 2px 6px rgba(0, 0, 0, 0.25)';
  el.style.cursor = 'pointer';
  return el;
};

const OrderTrackingMap = ({ orderId, orderData }) => {
  const mapContainer = useRef(null);
  const map = useRef(null);
  const markersRef = useRef([]);

  const [isMapLoading, setIsMapLoading] = useState(true);
  const [isDataLoading, setIsDataLoading] = useState(false);
  const [trackingData, setTrackingData] = useState(null);
  const [error, setError] = useState(null);

  const fetchTrackingData = async () => {
    if (!orderId && !orderData) {
      setError('Không có dữ liệu đơn hàng.');
      return;
    }
    setIsDataLoading(true);
    setError(null);
    try {
      let data;
      if (orderData) {
        data = orderData;
      } else {
        const response = await axiosInstance.get(
          `/api/v1/orders/tracking/${orderId}`,
        );
        data = response.data.data.data;
      }
      setTrackingData(data);
    } catch (err) {
      console.error('Lỗi khi lấy dữ liệu tracking:', err);
      setError(err.message || 'Không thể tải dữ liệu theo dõi');
    } finally {
      setIsDataLoading(false);
    }
  };

  useEffect(() => {
    if (map.current || !mapContainer.current) return;

    map.current = new maplibregl.Map({
      container: mapContainer.current,
      style: `https://maps.geoapify.com/v1/styles/positron/style.json?apiKey=${GEOAPIFY_PUBLIC_KEY}`,
      center: [105.7749, 10.0307],
      zoom: 12,
      pitch: 0,
      bearing: 0,
      minZoom: 4,
      maxBounds: [
        [102.1, 8.5],
        [109.5, 23.5],
      ],
    });

    map.current.addControl(
      new maplibregl.NavigationControl({ showCompass: false }),
      'top-right',
    );

    map.current.on('load', () => {
      setIsMapLoading(false);
      fetchTrackingData();
    });

    return () => {
      markersRef.current.forEach((m) => m.remove());
      markersRef.current = [];
      map.current?.remove();
      map.current = null;
    };
  }, [orderId]);

  useEffect(() => {
    if (!map.current || !trackingData || isMapLoading) return;

    const runAsyncLayerAddition = async () => {
      if (map.current?.isStyleLoaded()) {
        await addTrackingLayer();
      } else {
        map.current?.once('load', () => addTrackingLayer());
      }
    };

    runAsyncLayerAddition();
  }, [trackingData, isMapLoading]);

  const addTrackingLayer = async () => {
    if (!trackingData || !map.current) return;

    markersRef.current.forEach((m) => m.remove());
    markersRef.current = [];

    const newMarkers = [];
    const allCoordinates = [];

    const startPoint = trackingData.trackingHistory?.[0]?.location?.coordinates;
    const currentLocation = trackingData.currentLocation?.coordinates;
    const destinationPoint = trackingData.recipientLocation?.coordinates;

    if (startPoint) {
      const [lng, lat] = startPoint;
      allCoordinates.push([lng, lat]);

      const popup = new maplibregl.Popup({ offset: 14 }).setHTML(`
        <div style="font-family: Inter, sans-serif; font-size: 12px; color: #111827;">
          <div style="font-weight: 600;">Cửa hàng xuất kho</div>
          <div style="color: #6b7280; margin-top: 2px;">${trackingData.trackingHistory?.[0]?.address || 'Kho / Cửa hàng'}</div>
        </div>
      `);

      const marker = new maplibregl.Marker({
        element: createDotMarkerEl('#374151', 16),
      })
        .setLngLat([lng, lat])
        .setPopup(popup)
        .addTo(map.current);

      newMarkers.push(marker);
    }

    if (
      currentLocation &&
      (!startPoint || currentLocation.toString() !== startPoint.toString())
    ) {
      const [lng, lat] = currentLocation;
      allCoordinates.push([lng, lat]);

      const popup = new maplibregl.Popup({ offset: 14 }).setHTML(`
        <div style="font-family: Inter, sans-serif; font-size: 12px; color: #111827;">
          <div style="font-weight: 600; color: #cb1c22;">Vị trí vận chuyển hiện tại</div>
          <div style="color: #6b7280; margin-top: 2px;">Cập nhật ${dayjs().format('HH:mm DD/MM/YYYY')}</div>
        </div>
      `);

      const marker = new maplibregl.Marker({
        element: createDotMarkerEl('#cb1c22', 20),
      })
        .setLngLat([lng, lat])
        .setPopup(popup)
        .addTo(map.current);

      newMarkers.push(marker);
    }

    if (destinationPoint) {
      const [lng, lat] = destinationPoint;
      allCoordinates.push([lng, lat]);

      const popup = new maplibregl.Popup({ offset: 14 }).setHTML(`
        <div style="font-family: Inter, sans-serif; font-size: 12px; color: #111827;">
          <div style="font-weight: 600; color: #15803d;">Địa chỉ nhận hàng</div>
          <div style="color: #6b7280; margin-top: 2px;">${trackingData.recipient?.address || 'Điểm giao hàng'}</div>
        </div>
      `);

      const destinationMarker = new maplibregl.Marker({
        element: createDotMarkerEl('#16a34a', 18),
      })
        .setLngLat([lng, lat])
        .setPopup(popup)
        .addTo(map.current);

      newMarkers.push(destinationMarker);
    }

    markersRef.current = newMarkers;

    if (startPoint && destinationPoint && map.current) {
      const routeGeometry = await fetchRoute(startPoint, destinationPoint);
      if (routeGeometry && map.current) {
        if (map.current.getLayer('predicted-route')) {
          map.current.removeLayer('predicted-route');
        }
        if (map.current.getSource('predicted-route')) {
          map.current.removeSource('predicted-route');
        }
        map.current.addSource('predicted-route', {
          type: 'geojson',
          data: {
            type: 'Feature',
            geometry: routeGeometry,
          },
        });
        map.current.addLayer({
          id: 'predicted-route',
          type: 'line',
          source: 'predicted-route',
          layout: { 'line-join': 'round', 'line-cap': 'round' },
          paint: {
            'line-color': '#cb1c22',
            'line-width': 4,
            'line-opacity': 0.75,
            'line-dasharray': [2, 2],
          },
        });
      }
    }

    if (
      startPoint &&
      currentLocation &&
      currentLocation.toString() !== startPoint.toString() &&
      map.current
    ) {
      if (map.current.getLayer('history-route')) {
        map.current.removeLayer('history-route');
      }
      if (map.current.getSource('history-route')) {
        map.current.removeSource('history-route');
      }
      map.current.addSource('history-route', {
        type: 'geojson',
        data: {
          type: 'Feature',
          geometry: {
            type: 'LineString',
            coordinates: [startPoint, currentLocation],
          },
        },
      });
      map.current.addLayer({
        id: 'history-route',
        type: 'line',
        source: 'history-route',
        layout: { 'line-join': 'round', 'line-cap': 'round' },
        paint: {
          'line-color': '#cb1c22',
          'line-width': 4,
          'line-opacity': 0.95,
        },
      });
    }

    if (allCoordinates.length > 0 && map.current) {
      const bounds = allCoordinates.reduce(
        (b, coord) => b.extend(coord),
        new maplibregl.LngLatBounds(allCoordinates[0], allCoordinates[0]),
      );
      map.current.fitBounds(bounds, { padding: 60, maxZoom: 14 });
    }
  };

  if (error) {
    return (
      <div className="rounded-[10px] border border-[#fecaca] bg-[#fef2f2] px-[14px] py-[11px] flex items-center gap-[8px] text-[13px] text-[#cb1c22]">
        <IoAlertCircleOutline size={18} className="shrink-0" />
        <span>{error}</span>
      </div>
    );
  }

  const timelineSteps = [];
  if (trackingData?.trackingHistory?.[0]) {
    const first = trackingData.trackingHistory[0];
    timelineSteps.push({
      key: 'start',
      icon: IoStorefrontOutline,
      iconColor: '#374151',
      title: 'Cửa hàng xuất kho',
      subtitle: first.address,
      time: first.timestamp
        ? dayjs(first.timestamp).format('HH:mm DD/MM/YYYY')
        : null,
      badge: TRACKING_STATUS_LABEL[first.status] || first.status,
    });
  }

  if (
    trackingData?.currentLocation?.coordinates &&
    (!trackingData?.trackingHistory?.[0]?.location?.coordinates ||
      trackingData.currentLocation.coordinates.toString() !==
        trackingData.trackingHistory[0].location.coordinates.toString())
  ) {
    timelineSteps.push({
      key: 'current',
      icon: IoNavigateOutline,
      iconColor: '#cb1c22',
      title: 'Đang trên đường vận chuyển',
      subtitle: 'Đơn hàng đang được giao tới địa chỉ nhận',
      time: null,
      badge: 'Đang giao',
    });
  }

  if (trackingData?.recipient?.address) {
    timelineSteps.push({
      key: 'destination',
      icon: IoLocationOutline,
      iconColor: '#15803d',
      title: 'Địa chỉ nhận hàng',
      subtitle: trackingData.recipient.address,
      time: null,
      badge: 'Điểm đến',
    });
  }

  return (
    <div className="flex flex-col gap-[14px]">
      <Spin spinning={isMapLoading || isDataLoading}>
        <div
          ref={mapContainer}
          className="w-full h-[240px] sm:h-[300px] rounded-[10px] border border-gray-200 overflow-hidden bg-[#f3f4f6]"
        />
      </Spin>

      {!isMapLoading && !isDataLoading && timelineSteps.length > 0 && (
        <div className="pt-[4px]">
          <div className="text-[13px] font-semibold text-[#374151] mb-[10px]">
            Lịch sử vận chuyển
          </div>

          <div className="flex flex-col">
            {timelineSteps.map((item, idx) => {
              const Icon = item.icon;
              const isLast = idx === timelineSteps.length - 1;
              return (
                <div key={item.key} className="flex items-start gap-[10px]">
                  <div className="flex flex-col items-center shrink-0">
                    <span
                      className="w-[26px] h-[26px] rounded-full bg-[#f3f4f6] border border-gray-200 flex items-center justify-center"
                      style={{ color: item.iconColor }}
                    >
                      <Icon size={13} />
                    </span>
                    {!isLast && (
                      <span className="w-[1.5px] h-[28px] bg-gray-200 my-[3px]" />
                    )}
                  </div>

                  <div className={`min-w-0 flex-1 ${isLast ? '' : 'pb-[12px]'}`}>
                    <div className="flex flex-wrap items-center gap-[8px]">
                      <span className="text-[13.5px] font-medium text-[#111827] leading-snug">
                        {item.title}
                      </span>
                      {item.badge && (
                        <span className="text-[11.5px] font-medium text-gray-600 bg-[#f3f4f6] px-[7px] py-[1px] rounded-full leading-snug">
                          {item.badge}
                        </span>
                      )}
                    </div>
                    {item.subtitle && (
                      <div className="text-[12.5px] text-gray-500 mt-[2px] leading-snug">
                        {item.subtitle}
                      </div>
                    )}
                    {item.time && (
                      <div className="text-[11.5px] text-gray-400 mt-[2px]">
                        {item.time}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};

export default OrderTrackingMap;
