(function () {
  "use strict";

  window.Spy = window.Spy || {};

  window.Spy.defaultCategories = [
    {
      id: "alltag",
      name: "Alltag",
      builtin: true,
      items: [
        "Flughafen", "Bahnhof", "U-Bahn", "Supermarkt", "Einkaufszentrum",
        "Restaurant", "Café", "Hotel", "Kino", "Theater",
        "Museum", "Bibliothek", "Schule", "Universität", "Krankenhaus",
        "Arztpraxis", "Apotheke", "Bank", "Post", "Fitnessstudio",
        "Schwimmbad", "Park", "Spielplatz", "Parkplatz", "Tankstelle",
        "Waschsalon", "Kiosk", "Markt", "Strand"
      ]
    },
    {
      id: "arbeit",
      name: "Arbeit",
      builtin: true,
      items: [
        "Büro", "Baustelle", "Werkstatt", "Lagerhalle", "Fabrik",
        "Küche", "Bäckerei", "Friseursalon", "Polizeistation", "Feuerwehr",
        "Gericht", "Rathaus", "Labor", "Autowerkstatt", "Kantine",
        "Mensa", "Rezeption", "Krankenhaus", "Schule", "Universität",
        "Restaurant", "Supermarkt", "Bank", "Post", "Fitnessstudio",
        "Lager", "Fabrikhalle", "Hotel", "Werkhalle"
      ]
    },
    {
      id: "freizeit",
      name: "Freizeit",
      builtin: true,
      items: [
        "Zoo", "Aquarium", "Freizeitpark", "Jahrmarkt", "Zirkus",
        "Stadion", "Konzerthalle", "Club", "Bar", "Biergarten",
        "Campingplatz", "Skigebiet", "Hafen", "Marktplatz", "Messe",
        "Festival", "Garten", "Parkanlage", "Tierpark", "Bowlingbahn",
        "Minigolf", "Escape Room", "Spielhalle", "Sportplatz", "Strand",
        "Ferienanlage", "Wandergebiet", "Aussichtspunkt", "Bootstour", "Konzert"
      ]
    },
    {
      id: "spezial",
      name: "Spezial",
      builtin: true,
      items: [
        "Kirche", "Friedhof", "Militärbasis", "Gefängnis", "Casino",
        "Botschaft", "Hochzeit", "Kreuzfahrtschiff", "U-Boot", "Raumstation",
        "Polizeirevier", "Feuerwehrstation", "Gerichtssaal", "Mine", "Ölplattform",
        "Forschungslabor", "Filmset", "Fernsehshow", "Konferenz", "Universität",
        "Schule", "Krankenhaus", "Hotel", "Restaurant", "Hafen",
        "Markt", "Stadion", "Museum", "Flughafen"
      ]
    },
    {
      id: "natur",
      name: "Natur",
      builtin: true,
      items: [
        "Wald", "Wüste", "Gebirge", "Fluss", "See",
        "Meer", "Insel", "Küste", "Dschungel", "Steppe",
        "Tal", "Wasserfall", "Vulkan", "Gletscher", "Höhle",
        "Klippe", "Ebene", "Sumpf", "Oase", "Fjord",
        "Schlucht", "Savanne", "Regenwald", "Tundra"
      ]
    }
  ];
})();
