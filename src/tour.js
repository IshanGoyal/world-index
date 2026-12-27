"use strict";

// Featured previews are local. The separate live player loads only on request.
const WorldTour = (() => {
  const opening = [
    "Swingverse",
    "Bogotown",
    "Afterlight",
    "True Scale Earth",
    "Kigali Drive",
    "Slopwater",
    "Bike Around NYC",
    "Fuji Drift",
    "Fly Around SG",
    "Covert Ornithological Operations",
    "Sete Colinas",
    "Teleoperator",
    "Neon Zenith",
    "Stanford Simulator",
    "CDMX Eagle",
    "Muterin Jakarta",
    "London Loop",
    "Slop New York",
    "Cayley",
    "Ruhrside",
    "Formula Racer",
    "Pelican Round Hong Kong",
    "Berlin Driving Simulator",
    "Miami OH Simulator",
    "Slop Toronto",
    "Crosstown",
    "Vilnius Tycoon",
    "Buenos Aires Berreta",
    "Slop Singapore",
  ];
  const captions = {
    "Ride Around SF": "Take an electric scooter down Lombard Street.",
    "Kōenji Station": "Walk the same Tokyo platform a century apart.",
    "Boris Bikes": "Pedal past Big Ben on a London hire bike.",
    Swingverse: "Swing between Brooklyn rooftops at sunset.",
    Bogotown: "Catch a TransMilenio bus across Bogotá.",
    Afterlight: "Explore an abandoned swimming pool after dark.",
    "True Scale Earth": "Take off from Coal Harbour in a seaplane.",
    "Kigali Drive": "Drive into the hills from the Convention Centre.",
    Slopwater: "Dive beneath the surface of an alien ocean.",
    "Bike Around NYC": "Pick a street in Manhattan and start pedaling.",
    "Fuji Drift": "Slide around hairpin turns on Mount Fuji.",
    "Fly Around SG": "Fly from Marina Bay to Changi Airport.",
    "Covert Ornithological Operations": "See downtown Toronto through the eyes of a pigeon.",
    "Sete Colinas": "Drive through Lisbon with Portuguese radio on.",
    Teleoperator: "Take the wheel on the streets of San Francisco.",
    "Neon Zenith": "Drive or fly through Hong Kong after dark.",
    "Stanford Simulator": "Bike from the Oval to Hoover Tower.",
    "CDMX Eagle": "Soar over the canals of Tenochtitlan in 1519.",
    "Muterin Jakarta": "Weave through Jakarta in a three-wheeled bajaj.",
    "London Loop": "Get behind the wheel of a London bus.",
    "Slop New York": "Trade your bicycle for a helicopter over Manhattan.",
    Cayley: "Take the controls and chart a flight of your own.",
    Ruhrside: "Cross the city by boat, car or plane.",
    "Formula Racer": "Race through the streets of Las Vegas.",
    "Pelican Round Hong Kong": "Cycle around Hong Kong at your own pace.",
    "Berlin Driving Simulator": "Explore Berlin from the driver’s seat.",
    "Miami OH Simulator": "Meet other players on campus and in Uptown.",
    "Slop Toronto": "Explore Toronto on foot or from the air.",
    Crosstown: "Make your way from the Flatiron to Harlem.",
    "Vilnius Tycoon": "Explore Vilnius from a bird’s-eye view.",
    "Buenos Aires Berreta": "Walk, cycle or fly through Buenos Aires.",
    "Slop Singapore": "See Singapore from street level or the sky.",
  };
  function create(worlds, featured) {
    const order = new Map(opening.map((name, i) => [name, i]));
    const priority = (w) =>
      featured.includes(w.id)
        ? featured.indexOf(w.id)
        : featured.length + (order.get(w.name) ?? opening.length);
    const deck = worlds.filter((w) => w.imageSource).sort((a, b) => priority(a) - priority(b));
    let cards = [],
      index = 0;
    function current() {
      const world = cards[index];
      return {
        world,
        index,
        total: cards.length,
        previous: cards[(index + cards.length - 1) % cards.length],
        next: cards[(index + 1) % cards.length],
        caption: world && captions[world.name],
      };
    }
    return {
      current,
      // Reordering the table should never jump the tour or repeat a stop.
      filter(rows, reset = false) {
        const previous = reset ? null : cards[index];
        const allowed = new Set(rows.map((w) => w.id));
        cards = deck.filter((w) => allowed.has(w.id));
        index = Math.max(0, cards.indexOf(previous));
        return current();
      },
      step(delta) {
        if (cards.length) index = (index + delta + cards.length) % cards.length;
        return current();
      },
      photo(w) {
        return "assets/" + (featured.includes(w.id) ? "" : "tour/") + w.id + ".webp";
      },
    };
  }
  return { create };
})();
if (typeof module !== "undefined" && module.exports) module.exports = WorldTour;
