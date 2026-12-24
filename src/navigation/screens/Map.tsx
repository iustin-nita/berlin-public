import {
  Map as MapView,
  Camera,
  type CameraRef,
  GeoJSONSource,
  type GeoJSONSourceRef,
  Layer,
  Images,
  UserLocation,
} from '@maplibre/maplibre-react-native';
import * as Location from 'expo-location';
import React from 'react';
import { AccessibilityInfo, ActivityIndicator, AppState, FlatList, Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { toast } from 'sonner-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { FeatureProps } from '../../types/api';
import { openDirections } from './map/navigationIntents';
import { MapTopChrome } from './map/MapTopChrome';
import { FilterSheet } from './map/FilterSheet';
import { ChoiceBar, getChoiceLabel } from './map/ChoiceBar';
import { RecenterButton } from './map/RecenterButton';
import { DetailsSheet } from './map/DetailsSheet';
import { MapHint } from './map/MapHint';
import { StatusBanner } from './map/StatusBanner';
import { ListViewItem } from './map/ListViewItem';
import { styles } from './Map.styles';
import { useMapNavigation } from '../MapNavigationContext';
import { useCachedFountainsData } from './map/useCachedFountainsData';
import { useNetworkStatus } from '../../hooks/useNetworkStatus';
import { MapScaleBar } from './map/MapScaleBar';
import { isInBerlin } from '../../utils/location';
import { getCurrentLngLat } from '../../utils/currentPosition';
import { requestPosition } from '../../utils/requestPosition';
import { CATEGORIES, CategoryKey, CATEGORY_LIST } from '../../constants/categories';
import { markerImages as buildMarkerImages, MARKER_ICON_SIZE } from '../../constants/markerAssets';
import { usePreferences } from '../../preferences/PreferencesContext';
import { palette } from '../../constants/tokens';
import { useTheme } from '../../hooks/useTheme';
import { lightImpact } from '../../utils/haptics';
import { getWalkingInfo, haversineDistance } from './map/utils';
import { ErrorBoundary } from '../../components/ErrorBoundary';

const BERLIN_CENTER: [number, number] = [13.405, 52.52];
const INITIAL_ZOOM = 12;

export function MapScreen() {
  const { isDark, colors } = useTheme();
  const { markerStyle } = usePreferences();
  const navigation = useNavigation<any>();
  const insets = useSafeAreaInsets();
  // Height of the floating top chrome (pill + search + chips) — list content
  // starts below it so rows aren't hidden behind the overlay.
  const chromeOffset = insets.top + 162;
  const [viewMode, setViewMode] = React.useState<'map' | 'list'>('map');
  const [filterOpen, setFilterOpen] = React.useState(false);

  // Defer Mapbox init to component mount so Fabric native views are ready
  const [mapboxReady, setMapboxReady] = React.useState(false);
  const mapboxInitRef = React.useRef(false);

  React.useEffect(() => {
    if (mapboxInitRef.current) return;
    mapboxInitRef.current = true;
    // MapLibre is tokenless — no access token or telemetry setup needed.
    setMapboxReady(true);
  }, []);

  const [userLocation, setUserLocation] = React.useState<[number, number] | null>(null);
  const [hasLocationPermission, setHasLocationPermission] = React.useState(false);
  const [isOutOfBounds, setIsOutOfBounds] = React.useState(false);
  const [selected, setSelected] = React.useState<FeatureProps | null>(null);
  const [candidates, setCandidates] = React.useState<FeatureProps[]>([]);
  // Render map layers only after the style is fully loaded to avoid Android dev-reload native view tag errors
  const [styleLoaded, setStyleLoaded] = React.useState(false);
  const [mapDrawn, setMapDrawn] = React.useState(false);
  const [mapFailures, setMapFailures] = React.useState(0);
  const mapLoadFailed = mapFailures > 0;
  const [mapAttempt, setMapAttempt] = React.useState(0);
  const loadedStyle = React.useRef<string | null>(null);

  const cameraRef = React.useRef<CameraRef>(null);
  const sourceRef = React.useRef<GeoJSONSourceRef>(null);
  const [cameraZoom, setCameraZoom] = React.useState<number>(INITIAL_ZOOM);
  const [cameraCenter, setCameraCenter] = React.useState<[number, number]>(BERLIN_CENTER);
  const hasInitiallyCentered = React.useRef(false);
  const hasHandledPendingFeature = React.useRef(false);
  // Counts what the user chose on the map, so a late position cannot undo it.
  const userActions = React.useRef(0);
  const actionsAtRecenter = React.useRef(0);
  const [locating, setLocating] = React.useState<'no' | 'refreshing' | 'waiting'>('no');

  const { pendingFeature, clearPendingFeature } = useMapNavigation();
  const [showMapHint, setShowMapHint] = React.useState(false);

  // Use caching hook for data management (now category-aware)
  const {
    features, loading, error, cacheAge, isStale, hasCachedData,
    activeCategories, toggleCategory, setCategories, refresh,
  } = useCachedFountainsData();
  const isOnline = useNetworkStatus();

  // The offline banner is only visual, so say it to screen reader users too.
  React.useEffect(() => {
    if (!isOnline) AccessibilityInfo.announceForAccessibility("You're offline");
  }, [isOnline]);

  // A favorite holds the details from the day it was saved; show the current ones once loaded.
  const selectedDetails = React.useMemo(
    () => (selected ? features.find((f) => f.id === selected.id) ?? selected : null),
    [features, selected]
  );

  // Compute distance and simple walking ETA from user location to selected feature
  const distanceInfo = React.useMemo(
    () => (selectedDetails ? getWalkingInfo(userLocation, selectedDetails.coordinates) : null),
    [userLocation, selectedDetails]
  );

  // Read the position at start and whenever the app returns to the foreground,
  // because permission may have changed in Settings and the user has usually moved.
  React.useEffect(() => {
    let isMounted = true;
    const updateLocation = async () => {
      try {
        const { granted } = await Location.getForegroundPermissionsAsync();
        if (isMounted) setHasLocationPermission(granted);
        if (!granted) return;
        const position = await getCurrentLngLat();
        if (isMounted) setUserLocation(position);
      } catch {}
    };
    updateLocation();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') updateLocation();
    });
    return () => { isMounted = false; subscription.remove(); };
  }, []);

  // Check if user is outside Berlin boundaries
  React.useEffect(() => {
    if (userLocation) {
      const [lon, lat] = userLocation;
      setIsOutOfBounds(!isInBerlin(lat, lon));
    }
  }, [userLocation]);

  const remountMap = React.useCallback(() => {
    loadedStyle.current = null;
    setStyleLoaded(false);
    setMapDrawn(false);
    setMapAttempt((attempt) => attempt + 1);
  }, []);

  // MapLibre never repeats a style request that ended in a sign-in page or a failed secure connection.
  React.useEffect(() => {
    if (!mapFailures || !isOnline) return;
    const timer = setTimeout(remountMap, Math.min(mapFailures, 4) * 15000);
    return () => clearTimeout(timer);
  }, [mapFailures, isOnline, remountMap]);

  // Tiles that never arrive must not keep the map in its loading state.
  React.useEffect(() => {
    if (!styleLoaded || mapDrawn) return;
    const timer = setTimeout(() => setMapDrawn(true), 15000);
    return () => clearTimeout(timer);
  }, [styleLoaded, mapDrawn]);

  // Check if user has seen the map hint, show if not. It closes by itself, so it waits for the markers.
  React.useEffect(() => {
    (async () => {
      try {
        const hasSeenHint = await AsyncStorage.getItem('hasSeenMapHint');
        if (!hasSeenHint && mapDrawn && features.length > 0) {
          setShowMapHint(true);
        }
      } catch {}
    })();
  }, [mapDrawn, features]);

  const handleDismissHint = React.useCallback(async () => {
    setShowMapHint(false);
    try {
      await AsyncStorage.setItem('hasSeenMapHint', 'true');
    } catch {}
  }, []);

  // Fly to user location once it becomes available on initial load
  const performInitialZoom = React.useCallback(() => {
    if (!hasInitiallyCentered.current && userLocation && styleLoaded && cameraRef.current && !pendingFeature && !hasHandledPendingFeature.current) {
      try {
        cameraRef.current.flyTo({
          center: isInBerlin(userLocation[1], userLocation[0]) ? userLocation : BERLIN_CENTER,
          zoom: 14,
          duration: 800,
        });
        hasInitiallyCentered.current = true;
      } catch (e) {
        if (__DEV__) console.warn('[Map] Failed to zoom to location', e);
      }
    }
  }, [userLocation, styleLoaded, pendingFeature]);

  React.useEffect(() => {
    performInitialZoom();
  }, [performInitialZoom]);

  useFocusEffect(
    React.useCallback(() => {
      const timer = setTimeout(performInitialZoom, 800);
      return () => { clearTimeout(timer); };
    }, [performInitialZoom])
  );

  // A position that arrives later must not pull the camera away from something the user chose.
  const markUserAction = React.useCallback(() => {
    hasInitiallyCentered.current = true;
    userActions.current += 1;
  }, []);

  const flyTo = React.useCallback((center: [number, number], zoom: number, duration: number) => {
    markUserAction();
    cameraRef.current?.flyTo({ center, zoom, duration });
  }, [markUserAction]);

  // Handle navigation from Favorites to Map: fly to feature and select it
  React.useEffect(() => {
    if (pendingFeature && cameraRef.current) {
      setViewMode('map');
      hasHandledPendingFeature.current = true;

      // Ensure the category for this feature is active
      const featureType = pendingFeature.type as CategoryKey | undefined;
      if (featureType && !activeCategories.has(featureType)) {
        toggleCategory(featureType);
        setSelected(pendingFeature);
      } else {
        const found = features.find((f) => f.id === pendingFeature.id);
        setSelected(found || pendingFeature);
      }

      flyTo(pendingFeature.coordinates, 15, 800);

      clearPendingFeature();
    }
  }, [pendingFeature, styleLoaded, features, activeCategories, clearPendingFeature, toggleCategory, flyTo]);

  const featureCollection = React.useMemo(() => {
    return {
      type: 'FeatureCollection',
      features: features.map((f) => ({
        type: 'Feature',
        id: f.id,
        properties: {
          id: f.id,
          title: f.title,
          description: f.description ?? '',
          type: f.type ?? 'drinking',
        },
        geometry: {
          type: 'Point',
          coordinates: f.coordinates,
        },
      })),
    } as const;
  }, [features]);

  const selectedId = selected?.id ?? '';
  const makeSelectedIconSize = React.useCallback(
    (baseSize: number) =>
      (['case', ['==', ['get', 'id'], selectedId], baseSize * 1.25, baseSize] as any),
    [selectedId]
  );

  const handleNavigate = React.useCallback(async () => {
    if (!selectedDetails) return;
    const [lng, lat] = selectedDetails.coordinates;
    try {
      await openDirections({ latitude: lat, longitude: lng, name: selectedDetails.title });
    } catch {
      toast.error('Could not open a maps app');
    }
  }, [selectedDetails]);

  const showPosition = React.useCallback((position: [number, number]) => {
    hasInitiallyCentered.current = true;
    if (isInBerlin(position[1], position[0])) {
      cameraRef.current?.flyTo({ center: position, zoom: Math.max(cameraZoom, 14), duration: 600 });
    } else {
      cameraRef.current?.flyTo({ center: BERLIN_CENTER, zoom: INITIAL_ZOOM, duration: 600 });
      toast('You are outside Berlin', { description: 'Showing the city centre, because all amenities are in Berlin.' });
    }
  }, [cameraZoom]);

  const handleRecenter = React.useCallback(async () => {
    // Answer the tap at once with the known position; a new one can take 10 seconds.
    const known = hasLocationPermission ? userLocation : null;
    if (known) showPosition(known);
    actionsAtRecenter.current = userActions.current;
    if (locating !== 'no') return;
    setLocating(known ? 'refreshing' : 'waiting');
    const position = await requestPosition();
    setLocating('no');
    if (!position) return;
    setHasLocationPermission(true);
    setUserLocation(position);
    if (userActions.current !== actionsAtRecenter.current) return;
    const target = (p: [number, number]) => (isInBerlin(p[1], p[0]) ? p : BERLIN_CENTER);
    if (known && haversineDistance(target(known), target(position)) < 25) return;
    showPosition(position);
  }, [hasLocationPermission, userLocation, locating, showPosition]);

  const handleToggleCategory = React.useCallback((key: CategoryKey) => {
    if (activeCategories.size === 1 && activeCategories.has(key)) {
      toast('Keep at least one category on');
      return;
    }
    toggleCategory(key);
  }, [activeCategories, toggleCategory]);

  // Search result handler: fly camera to geocoded coords
  const handleSearchResult = React.useCallback((coords: [number, number]) => {
    setViewMode('map');
    setSelected(null);
    setCandidates([]);
    flyTo(coords, 15, 800);
  }, [flyTo]);

  const getFeatureCoordinate = React.useCallback((f: any): [number, number] | null => {
    let coords: any = f?.geometry?.coordinates;
    if (Array.isArray(coords)) {
      if (Array.isArray(coords[0])) coords = coords[0];
      if (typeof coords[0] === 'number' && typeof coords[1] === 'number') {
        return [coords[0], coords[1]];
      }
    }
    return null;
  }, []);

  // Build Mapbox marker images record for the active marker style
  const markerImages = React.useMemo(() => buildMarkerImages(markerStyle), [markerStyle]);
  const markerIconSize = MARKER_ICON_SIZE[markerStyle];

  // Build SymbolLayers for each active category
  const shapeLayers = React.useMemo(() => {
    // "Clean Berlin" cluster bubbles: solid blue, white ring, soft blue glow.
    const clusterPalette = { fill: palette.blue, stroke: 'rgba(255,255,255,0.92)', glow: 'rgba(26,86,219,0.26)' };

    const layers: React.ReactElement[] = [];

    // Selection halo
    layers.push(
      <Layer
        type="circle"
        key="selectedHalo"
        id="selectedHalo"
        filter={["==", ["get", "id"], selectedId] as any}
        style={{
          circleRadius: 12,
          circleColor: '#ffffff',
          circleOpacity: 0.8,
          circleStrokeColor: clusterPalette.fill,
          circleStrokeWidth: 2,
        }}
      />
    );

    // Cluster layers
    layers.push(
      <Layer
        type="circle"
        key="clusterGlow"
        id="clusterGlow"
        filter={["has", "point_count"] as any}
        style={{
          circleColor: clusterPalette.glow,
          circleOpacity: 1,
          circleRadius: ['step', ['get', 'point_count'], 22, 20, 26, 50, 32] as any,
          circleBlur: 0.5,
        }}
      />
    );
    layers.push(
      <Layer
        type="circle"
        key="clusteredPoints"
        id="clusteredPoints"
        filter={["has", "point_count"] as any}
        style={{
          circleColor: clusterPalette.fill,
          circleOpacity: 0.92,
          circleStrokeWidth: 2,
          circleStrokeColor: clusterPalette.stroke,
          circleRadius: ['step', ['get', 'point_count'], 16, 20, 20, 50, 26] as any,
        }}
      />
    );
    layers.push(
      <Layer
        type="symbol"
        key="clusterCount"
        id="clusterCount"
        filter={["has", "point_count"] as any}
        style={{
          textField: ['get', 'point_count'] as any,
          textFont: ['Noto Sans Regular'],
          textSize: 12,
          textColor: '#ffffff',
        }}
      />
    );

    // One SymbolLayer per active category
    for (const cat of CATEGORY_LIST) {
      if (!activeCategories.has(cat.key)) continue;
      layers.push(
        <Layer
        type="symbol"
          key={`symbol_${cat.key}`}
          id={`symbol_${cat.key}`}
          filter={["==", ["get", "type"], cat.key] as any}
          style={{
            iconImage: cat.markerImageKey,
            iconSize: makeSelectedIconSize(markerIconSize),
            iconAllowOverlap: true,
            iconIgnorePlacement: true,
            iconAnchor: 'bottom',
          }}
        />
      );
    }

    return layers;
  }, [selectedId, makeSelectedIconSize, activeCategories, markerIconSize]);

  // Features sorted by distance for list view
  const sortedFeatures = React.useMemo(() => {
    if (!userLocation) return features;
    return [...features].sort((a, b) =>
      haversineDistance(userLocation, a.coordinates) - haversineDistance(userLocation, b.coordinates)
    );
  }, [features, userLocation]);

  // The card explains the problem and offers Retry, so other banners stay hidden with it.
  const showStateCard = viewMode === 'map' && !selected && !filterOpen
    && (mapLoadFailed || Boolean(!loading && error && !hasCachedData));
  // Places can arrive seconds before the map, and the first drawing after an install compiles
  // MapLibre's shaders on the main thread. A blank map must show that it still loads.
  const showSpinner = loading || (viewMode === 'map' && !mapDrawn && !mapLoadFailed && !showStateCard);

  const handleToggleView = React.useCallback(() => {
    setViewMode((v) => (v === 'map' ? 'list' : 'map'));
  }, []);

  const handleListItemPress = React.useCallback((item: FeatureProps) => {
    lightImpact();
    setSelected(item);
    setViewMode('map');
    flyTo(item.coordinates, 15, 800);
  }, [flyTo]);

  if (!mapboxReady) {
    return (
      <View style={styles.container}>
        <View style={styles.loadingOverlay}>
          <ActivityIndicator />
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <MapView
        key={mapAttempt}
        style={styles.map}
        mapStyle={colors.mapStyle}
        onDidFinishLoadingStyle={() => {
          loadedStyle.current = colors.mapStyle;
          setStyleLoaded(true);
          setMapFailures(0);
        }}
        onDidFinishRenderingMapFully={() => setMapDrawn(true)}
        onDidFailLoadingMap={() => {
          // An old saved style is shown first; without a connection its update then fails.
          if (loadedStyle.current === colors.mapStyle) return;
          setMapFailures((failures) => failures + 1);
          if (__DEV__) console.warn('[Map] Map loading error');
        }}
        onRegionWillChange={(e) => {
          // The start of a gesture counts; its end arrives up to a second later.
          if (e.nativeEvent.userInteraction) markUserAction();
        }}
        onRegionDidChange={(e: any) => {
          const z = e?.nativeEvent?.zoom;
          if (typeof z === 'number') setCameraZoom(z);
          const center = e?.nativeEvent?.center;
          if (Array.isArray(center) && center.length >= 2) {
            const [lng, lat] = center as [number, number];
            if (typeof lng === 'number' && typeof lat === 'number') {
              setCameraCenter([lng, lat]);
            }
          }
        }}
        onPress={() => {
          // Fires only for empty-area taps; feature taps are handled in
          // GeoJSONSource.onPress (which calls stopPropagation).
          setSelected(null);
          setCandidates([]);
        }}
        logo={false}
        // The list covers the map: keep screen readers out of what is behind it.
        accessibilityElementsHidden={viewMode === 'list'}
        importantForAccessibility={viewMode === 'list' ? 'no-hide-descendants' : 'auto'}
        // Bottom right is covered by the recenter button, and the
        // OpenStreetMap credit must stay visible.
        attributionPosition={{ bottom: 4, left: 12 }}
        scaleBar={false}
      >
        <Camera
          ref={cameraRef}
          initialViewState={{ center: BERLIN_CENTER, zoom: INITIAL_ZOOM }}
        />
        {styleLoaded ? (
          <>
            <Images images={markerImages} />
            {hasLocationPermission ? <UserLocation /> : null}

            <GeoJSONSource
              id="fountains"
              ref={sourceRef}
              data={featureCollection as any}
              cluster
              clusterRadius={44}
              clusterMaxZoom={13}
              hitbox={{ top: 15, right: 15, bottom: 15, left: 15 }}
              onPress={async (e: any) => {
                e.stopPropagation?.();
                const feat = e.nativeEvent?.features?.[0];
                if (!feat) return;
                markUserAction();
                const props: any = feat.properties;
                if (props?.cluster) {
                  const coord = getFeatureCoordinate(feat);
                  if (!coord) return;
                  let nextZoom = Math.min(Math.max(cameraZoom + 2, 13), 17);
                  try {
                    const clusterId = props.cluster_id;
                    if (clusterId != null && sourceRef.current?.getClusterExpansionZoom) {
                      nextZoom = await sourceRef.current.getClusterExpansionZoom(clusterId);
                    }
                  } catch {
                    // fall back to heuristic zoom
                  }
                  flyTo(coord, nextZoom, 500);
                  return;
                }
                if (showMapHint) handleDismissHint();
                const nonCluster = (e.nativeEvent?.features || []).filter((f: any) => !f.properties?.cluster);
                const tappedIds = new Set<string>(nonCluster.map((f: any) => String(f.properties?.id ?? f.id)));
                // Up to 53 chargers share one address; offer entries that read the same only once.
                const distinct = new Map<string, FeatureProps>();
                for (const it of features) {
                  if (!tappedIds.has(it.id)) continue;
                  const label = getChoiceLabel(it);
                  if (!distinct.has(label)) distinct.set(label, it);
                }
                const tapped = Array.from(distinct.values()).slice(0, 6);
                if (tapped.length > 1) {
                  // Let the user pick first; the details sheet would cover the choices.
                  setSelected(null);
                  setCandidates(tapped);
                  return;
                }
                setCandidates([]);
                const id = String(props?.id ?? feat.id);
                const found = features.find((it) => it.id === id);
                if (found) setSelected(found);
              }}
            >
              {shapeLayers}
            </GeoJSONSource>
          </>
        ) : null}
      </MapView>

      {showSpinner && (
        // Never block the map: a slow feed can take up to 30 seconds.
        <View style={styles.loadingOverlay} pointerEvents="none">
          <ActivityIndicator size={mapDrawn ? 'small' : 'large'} accessibilityLabel="Loading map" />
        </View>
      )}

      {showStateCard ? (
        <View style={[styles.stateOverlay, { top: chromeOffset + 8 }]}>
          <Text style={styles.stateTitle}>
            {mapLoadFailed
              ? 'Map failed to load'
              : !isOnline
              ? 'No cached data available yet'
              : 'Unable to load amenities'}
          </Text>
          <Text style={styles.stateText}>
            {mapLoadFailed
              ? 'Check your connection and try again.' + (hasCachedData ? ' Saved amenities are also available in list view.' : '')
              : !isOnline
              ? 'Connect once to download Berlin amenity data, then you can keep browsing cached results when offline.'
              : 'The amenity feed could not be loaded right now. You can try again in a moment.'}
          </Text>
          <View style={styles.stateActions}>
            <Pressable
              style={[styles.stateButton, styles.stateButtonPrimary]}
              onPress={() => {
                if (mapLoadFailed) {
                  setMapFailures(0);
                  remountMap();
                }
                refresh().catch(() => {});
              }}
              accessibilityRole="button"
              accessibilityLabel="Retry loading amenity data"
            >
              <Text style={styles.stateButtonText}>Retry</Text>
            </Pressable>
          </View>
        </View>
      ) : null}

      {showMapHint && viewMode === 'map' && !showStateCard && <MapHint onDismiss={handleDismissHint} />}

      <MapTopChrome
        onSettings={() => navigation.navigate('Settings')}
        onSearchResult={handleSearchResult}
        viewMode={viewMode}
        onToggleView={handleToggleView}
        activeCategories={activeCategories}
        onToggleCategory={handleToggleCategory}
        onOpenFilters={() => setFilterOpen(true)}
      />

      {viewMode === 'map' && !selected && !filterOpen && !showStateCard && !showMapHint && candidates.length < 2 && <StatusBanner
        isOnline={isOnline}
        cacheAge={cacheAge}
        isStale={isStale}
        isOutOfBounds={isOutOfBounds}
        error={error}
        onRefresh={() => { refresh().catch(() => {}); }}
      />}

      {viewMode === 'list' || candidates.length > 1 ? null : (
        <MapScaleBar zoomLevel={cameraZoom} latitude={cameraCenter[1]} offsetBottom={32} />
      )}
      {viewMode === 'map' ? (
        <ChoiceBar
          candidates={candidates}
          onPick={(c) => {
            setSelected(c);
            setCandidates([]);
            flyTo(c.coordinates, 15, 400);
          }}
        />
      ) : null}

      {viewMode === 'map' ? <RecenterButton onPress={handleRecenter} busy={locating === 'waiting'} /> : null}

      <FilterSheet
        visible={filterOpen}
        activeCategories={activeCategories}
        onToggle={handleToggleCategory}
        setCategories={setCategories}
        onClose={() => setFilterOpen(false)}
      />

      {/* List view overlay */}
      {viewMode === 'list' ? (
        <View style={[styles.listOverlay, { backgroundColor: colors.background }]}>
          <FlatList
            data={sortedFeatures}
            keyExtractor={(item) => item.id}
            contentContainerStyle={[styles.listContent, { paddingTop: chromeOffset }]}
            ListHeaderComponent={
              <StatusBanner
                inline
                isOnline={isOnline}
                cacheAge={cacheAge}
                isStale={isStale}
                isOutOfBounds={isOutOfBounds}
                error={error}
                onRefresh={() => { refresh().catch(() => {}); }}
              />
            }
            ListEmptyComponent={<Text style={{ color: colors.textSecondary, padding: 16 }}>{loading ? 'Loading amenities…' : 'No amenities to show.'}</Text>}
            renderItem={({ item }) => (
              <ListViewItem
                item={item}
                userLocation={userLocation}
                onPress={handleListItemPress}
              />
            )}
          />
        </View>
      ) : null}

      <DetailsSheet
        selected={selectedDetails}
        onClose={() => setSelected(null)}
        distanceInfo={distanceInfo}
        isOnline={isOnline}
        onNavigate={handleNavigate}
      />
    </View>
  );
}

export function MapScreenWithBoundary() {
  return (
    <ErrorBoundary>
      <MapScreen />
    </ErrorBoundary>
  );
}
