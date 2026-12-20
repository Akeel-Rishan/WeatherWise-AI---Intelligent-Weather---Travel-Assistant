# Weather Map

## Google Maps setup

1. Create or select a Google Cloud project, link billing, and enable **Maps JavaScript API**. [Google setup guide](https://developers.google.com/maps/documentation/javascript/get-api-key)
2. Create a browser API key. Under application restrictions, choose **Websites** and allow `http://localhost:3000/*` and your production domain. Under API restrictions, allow **Maps JavaScript API**. Use separate keys for local and production where practical. [Key restrictions](https://developers.google.com/maps/api-security-best-practices)
3. In Google Maps Platform **Map Management**, create a Map ID of type **JavaScript**, with **Vector** rendering. Copy the Map ID into the local frontend configuration. [Map ID setup](https://developers.google.com/maps/documentation/javascript/map-ids/get-map-id)
4. Set both values in `frontend/.env.local`, then restart the frontend. Set them on your frontend host before building for deployment. Keep the actual key out of Git.

```dotenv
NEXT_PUBLIC_GOOGLE_MAPS_API_KEY=your_restricted_browser_key
NEXT_PUBLIC_GOOGLE_MAP_ID=your_javascript_vector_map_id
```

Local development can use `DEMO_MAP_ID` to try Advanced Markers when no Map ID is configured. Production builds require a configured Map ID. For native dark styling, use a vector Map ID that supports Google's light and dark roadmap styles. The app passes `LIGHT` or `DARK` at map creation and restores the last idle camera when the theme changes. The SDK may choose raster rendering on unsupported devices. [Map schemes](https://developers.google.com/maps/documentation/javascript/mapcolorscheme) · [Map options](https://developers.google.com/maps/documentation/javascript/reference/map#MapOptions)

The dashboard starts loading the preview within 200 px of the viewport when a location is selected. Its skeleton reserves 240 px on mobile and 280 px on desktop. The first mounted map triggers the Google script. Every constructed map, including a preview or a map recreated when the theme changes, can count toward the Dynamic Maps SKU. Set a sensible quota and monitor usage with a billing budget alert. [Usage and billing](https://developers.google.com/maps/documentation/javascript/usage-and-billing)

## Using the map

Open `/map?pin=latitude,longitude` to share a temporary pin. Clicked coordinates use four decimal places and longitude in `[-180, 180)`. A click at the antimeridian uses `-180`. The map uses Google’s strict bounds with latitude from −85° to 85°. The weather API and dashboard share an overview cache by two-decimal coordinate cell and unit. Reverse lookup uses the WeatherWise backend and runs independently of weather fetching. An unnamed or unavailable lookup leaves a usable **Dropped pin**.

Focus the map to pan with the arrow keys and zoom with `+`/`−`. **Drop pin at map center** is a keyboard alternative to clicking. Escape closes an open popup while focus is in the map. **Clear pin** is also available in the details panel. On touch screens, drag inside the map to pan and start page scrolling on the details panel or the surrounding margins. The dashboard preview allows dragging and pinch zoom, with wheel scrolling reserved for the page.

**Find my location** first shows the location dot and an accuracy circle using a rounded point and a capped accuracy estimate in memory. **Use this point** starts weather and reverse-geocoding requests for the rounded point. **Set as my location** persists it as the ordinary dashboard selection and adds it to recents.

The Google logo and attribution links stay in their native positions. Map panes are isolated below the app's search dropdown, sheets and dialogs. The frontend currently emits no Content Security Policy. If the deployment adds one, follow Google's allowlist and nonce guidance for the Maps JavaScript API. [Google Maps CSP guide](https://developers.google.com/maps/documentation/javascript/content-security-policy)

## Troubleshooting

- **API key or Map ID not configured.** Verify the variable names and restart or rebuild the frontend. Search and details for the selected location or a shared pin remain available.
- **Check the key and billing.** Verify billing, the Maps JavaScript API restriction, and the exact origin you use locally or in production. Reload the page after changing Google Cloud credentials or restrictions. The SDK is shared for the life of a document.
- **Check your connection.** Allow the Maps script and tiles to load. **Retry map** remounts the provider. A map that was already loaded can keep accepting pins offline and request weather when the connection returns.
