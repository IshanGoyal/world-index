"use strict";
// One pin per primary place. Search terms can include other cities, travel routes
// and fictional inspirations, so only the catalog's place and country count.
const WorldPlaces = (() => {
  // Approximate city anchors in [latitude, longitude] degrees. These describe
  // the place as a whole. An individual game may open in another neighborhood.
  const anchors = {
    // Rounded from the Coordinates field of each city's English Wikipedia
    // article, including https://en.wikipedia.org/wiki/New_York_City and
    // https://en.wikipedia.org/wiki/San_Francisco. No geocoder runs at runtime.
    "Aalborg, Denmark": [57.05, 9.917],
    "Ann Arbor, United States": [42.281, -83.748],
    "Barcelona, Spain": [41.383, 2.177],
    "Calgary, Canada": [51.047, -114.063],
    "Chennai, India": [13.082, 80.275],
    "Copenhagen, Denmark": [55.676, 12.568],
    "Ede, Netherlands": [52.05, 5.667],
    "Geneva, Switzerland": [46.202, 6.147],
    "Glens Falls, United States": [43.312, -73.648],
    "Goiânia, Brazil": [-16.667, -49.25],
    "Guangzhou, China": [23.13, 113.26],
    "Harare, Zimbabwe": [-17.829, 31.052],
    "Kaduna, Nigeria": [10.517, 7.433],
    "Kahramanmaraş, Türkiye": [37.583, 36.933],
    "Kazan, Russia": [55.796, 49.109],
    "Leuven, Belgium": [50.883, 4.7],
    "Minneapolis, United States": [44.982, -93.269],
    "Mississauga, Canada": [43.6, -79.65],
    "Montreux, Switzerland": [46.435, 6.912],
    "Mumbai, India": [19.076, 72.877],
    "Nairobi, Kenya": [-1.286, 36.817],
    "New York City, United States": [40.713, -74.006],
    "Niseko, Japan": [42.8, 140.683],
    "Oakland, United States": [37.804, -122.271],
    "Oxford, United Kingdom": [51.752, -1.258],
    "Pardubice, Czechia": [50.039, 15.779],
    "Paris, France": [48.857, 2.352],
    "Riyadh, Saudi Arabia": [24.638, 46.715],
    "San Francisco, United States": [37.778, -122.416],
    "Seville, Spain": [37.389, -5.995],
    "Taipei, Taiwan": [25.038, 121.563],
    "Tehran, Iran": [35.689, 51.39],
    "Uruapan, Mexico": [19.421, -102.063],
    "Utrecht, Netherlands": [52.091, 5.122],
    "València, Spain": [39.47, -0.376],
    "Vilnius, Lithuania": [54.687, 25.28],
    "Warsaw, Poland": [52.23, 21.011],
    "Wuhan, China": [30.595, 114.297],
    "Xining, China": [36.622, 101.78],
    "Zürich, Switzerland": [47.374, 8.541],

    // Fujisan Mountain Area, https://whc.unesco.org/en/list/1418/maps
    "Mount Fuji, Japan": [35.36083, 138.7275],

    // Representative data/catalog.js centers for shared locations. A fixed
    // point keeps the pin in place even when a filter removes its source row.
    "Atlanta, United States": [33.7756, -84.3963],
    "Bengaluru, India": [12.9116, 77.6389],
    "Berlin, Germany": [52.5174, 13.3951],
    "Boston, United States": [42.3505, -71.1054],
    "Buenos Aires, Argentina": [-34.6385, -58.3625],
    "Cambridge, United States": [42.377, -71.1167],
    "Delhi, India": [28.5463, 77.1968],
    "Helsinki, Finland": [60.1666, 24.9435],
    "Ho Chi Minh City, Vietnam": [10.787, 106.711],
    "Hong Kong, China": [22.32, 114.169],
    "Jakarta, Indonesia": [-6.1872, 106.8235],
    "Kolkata, India": [22.5726, 88.3639],
    "Las Vegas, United States": [36.1126, -115.174],
    "Lisbon, Portugal": [38.7076, -9.1366],
    "London, United Kingdom": [51.5009, -0.1206],
    "Los Angeles, United States": [34.048, -118.2521],
    "Melbourne, Australia": [-37.8136, 144.9631],
    "Mexico City, Mexico": [19.420107, -99.160154],
    "Philadelphia, United States": [39.9522, -75.1932],
    "Prague, Czechia": [50.087, 14.421],
    "San Sebastián, Spain": [43.3183, -1.9812],
    "Santa Barbara, United States": [34.4208, -119.6982],
    "Seattle, United States": [47.6553, -122.3035],
    "Shanghai, China": [31.2313, 121.47],
    "Shenzhen, China": [22.5446, 114.0545],
    "Singapore, Singapore": [1.2836, 103.8565],
    "Tel Aviv, Israel": [32.0607, 34.7693],
    "Tokyo, Japan": [35.6769, 139.7639],
    "Toronto, Canada": [43.6535, -79.3839],
    "Vancouver, Canada": [49.2609, -123.114],
  };

  const regions = new Intl.DisplayNames(["en"], { type: "region" });
  function primary(world) {
    let { place: name, country } = world;
    // Creator submissions may use ISO codes for the same cities as the catalog.
    if (/^[A-Z]{2}$/.test(country)) country = regions.of(country);
    if (country === "United States" && name === "New York") name = "New York City";
    if (country === "United States" && name === "Washington") name = "Washington, D.C.";
    if (country === "Spain" && name === "Donostia / San Sebastián") name = "San Sebastián";
    if (name === "Hong Kong" && country === "Hong Kong") country = "China";
    // worldhood includes Tampere too. Its catalog center falls in Helsinki.
    if (country === "Finland" && name === "Helsinki and Tampere") name = "Helsinki";
    return { name, country };
  }

  function slug(name) {
    return name
      .normalize("NFKD")
      .replace(/\p{M}/gu, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
  }

  function groups(rows) {
    const byPlace = new Map();
    const unmapped = [];
    for (const world of rows) {
      const { name, country } = primary(world);
      const key = `${name}, ${country}`;
      const center = anchors[key] || world.center;
      const [lat, lon] = Array.isArray(center) ? center : [];
      // Unknown countries include an ambiguous Cambridge. Never assign a
      // country from the name alone or fall back to a national midpoint.
      if (
        !name ||
        !country ||
        !Number.isFinite(lat) ||
        !Number.isFinite(lon) ||
        Math.abs(lat) > 90 ||
        Math.abs(lon) > 180
      ) {
        unmapped.push(world);
        continue;
      }
      if (!byPlace.has(key)) {
        // The original Cambridge link is in Massachusetts. Keep both IDs
        // stable even when a search leaves just one city on the map.
        const id = key === "Cambridge, United Kingdom" ? "cambridge-uk" : slug(name);
        byPlace.set(key, { id, name, country, lat, lon, worlds: [] });
      }
      byPlace.get(key).worlds.push(world);
    }
    const places = [...byPlace.values()].sort(
      (a, b) => b.worlds.length - a.worlds.length || a.name.localeCompare(b.name, "en"),
    );
    return { places, unmapped };
  }

  return { groups };
})();
if (typeof module !== "undefined" && module.exports) module.exports = WorldPlaces;
