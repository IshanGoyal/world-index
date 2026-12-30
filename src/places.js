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

    "Aachen, Germany": [50.7764,6.0839],
    "Addis Ababa, Ethiopia": [9,38.75],
    "Ahmedabad, India": [23.0409,72.5],
    "Almaty, Kazakhstan": [43.2364,76.9457],
    "Amsterdam, Netherlands": [52.37,4.895],
    "Astana, Kazakhstan": [51.1694,71.4491],
    "Athens, Greece": [37.9715,23.7267],
    "Auckland, New Zealand": [-36.8523,174.7691],
    "Austin, United States": [30.2649,-97.7474],
    "Baku, Azerbaijan": [40.36,49.85],
    "Beijing, China": [39.9163,116.3972],
    "Belgrade, Serbia": [44.8178,20.4569],
    "Bogotá, Colombia": [4.5981,-74.076],
    "Cambridge, United Kingdom": [52.205,0.119],
    "Cape Town, South Africa": [-33.9045,18.4205],
    "Chiang Mai, Thailand": [18.789,98.986],
    "Chicago, United States": [41.8756,-87.6244],
    "Chongqing, China": [29.55,106.57],
    "Dhaka, Bangladesh": [23.7644,90.389],
    "Douala, Cameroon": [4.04827,9.70428], // GeoNames https://www.geonames.org/2232593/douala.html
    "Dubai, United Arab Emirates": [25.1955,55.2757],
    "Edinburgh, United Kingdom": [55.9495,-3.1908],
    "Frankfurt am Main, Germany": [50.1106,8.6821],
    "Groningen, Netherlands": [53.2191,6.568],
    "Gurugram, India": [28.456,77.029],
    "Houston, United States": [29.7604,-95.3698],
    "Hyderabad, India": [17.4185,78.3445],
    "Istanbul, Türkiye": [40.968,29.0665],
    "Jaipur, India": [26.9239,75.8267],
    "Kanpur, India": [26.4499,80.3319],
    "Kathmandu, Nepal": [27.7215,85.362],
    "Kigali, Rwanda": [-1.954,30.0932],
    "Kochi, India": [9.9658,76.2421],
    "Kraków, Poland": [50.0614,19.9372],
    "Kuala Lumpur, Malaysia": [3.139,101.687],
    "Kyoto, Japan": [35.0116,135.7681],
    "Lower Manhattan, New York, United States": [40.704,-74.013],
    "Luxembourg City, Luxembourg": [49.6098,6.1352],
    "Lviv, Ukraine": [49.8397,24.0297],
    "Madrid, Spain": [40.4168,-3.7035],
    "Manchester, United Kingdom": [53.4668,-2.2339],
    "Manhattan, New York, United States": [40.758,-73.9855],
    "Monaco, Monaco": [43.7384,7.4246],
    "Montréal, Canada": [45.5048,-73.5772],
    "Munich, Germany": [48.1372,11.5748],
    "New Delhi, India": [28.6129,77.2295],
    "New Haven, United States": [41.3163,-72.9223],
    "Osaka, Japan": [34.6937,135.5023],
    "Ottawa, Canada": [45.4211,-75.6903],
    "Pokhara, Nepal": [28.2096,83.9596],
    "Poznań, Poland": [52.4083,16.9335],
    "Pune, India": [18.5214,73.8545],
    "Rome, Italy": [41.8922,12.4852],
    "San José, United States": [37.2527,-121.9427],
    "Seoul, South Korea": [37.5833,126.9834],
    "Slovenia (whole country), Slovenia": [46.05,14.508],
    "Srinagar, India": [34.0745,74.811],
    "St. Louis, United States": [38.627,-90.187],
    "Sydney, Australia": [-33.891,151.277],
    "Tashkent, Uzbekistan": [41.3123,69.2787],
    "Venice, Italy": [45.44,12.33],
    "Vienna, Austria": [48.203,16.369],
    "Washington, D.C., United States": [38.9076,-77.0723],
    "Wellesley, United States": [42.298,-71.265],
    "Yangon, Myanmar (Burma)": [16.7795,96.1582],
    "Zwolle, Netherlands": [52.5126,6.0936],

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
