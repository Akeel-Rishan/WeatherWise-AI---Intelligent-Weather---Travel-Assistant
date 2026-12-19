# Weather Map

The Weather Map route supports temporary pins at /map?pin=latitude,longitude. Pin coordinates are rounded to four decimal places. Longitude wraps into [-180, 180), so 180 and -180 refer to one pin. The map is bounded to one copy of the world and uses OpenStreetMap raster tiles. The weather API and Dashboard share a query cache by two-decimal coordinate cell and response unit. Reverse lookup is independent of weather loading. An unnamed or unavailable lookup leaves a usable Dropped pin. When offline, dropping a pin updates the current browser URL locally and weather loads once the connection returns.

Use the map to pan and zoom, or focus it and use arrow keys and +/−. Drop pin at map center is a keyboard alternative to clicking the map. Escape closes an open popup while focus is in the map. Clear pin is also available in the details panel. On touch screens the map owns drags inside its rectangle. Start a page scroll on the details panel or the surrounding margins. The Dashboard preview allows dragging and pinch zoom, and leaves the mouse wheel to the page.

Find my location prompts only when selected. The dotted location marker and accuracy circle use a rounded point and a capped accuracy estimate in memory. Use this point enables a weather and name lookup for the rounded point. Set as my location is the action that persists a location in the ordinary Dashboard selection and recents.

The Dashboard preview reserves the same 240 px or 280 px as its loading state. The map module and tiles load when the preview comes within 200 px of the viewport. If the weather API is unavailable, the selected location can still be shown on the map. When multiple tiles fail, the map keeps its markers and details available, and Retry map tiles remounts the tile layer.

The frontend uses NEXT_PUBLIC_MAP_TILE_URL at build time. The default public tile endpoint is for light use. Keep the visible OpenStreetMap attribution and the provider's caching behavior, and choose a provider suited to production traffic. [OpenStreetMap Tile Usage Policy](https://operations.osmfoundation.org/policies/tiles/)
