"""The hand-checked part of the dataset: which OpenStreetMap ways make up each official piste.

Numbers, names and colours follow the official list of the Alpe Cimbra ski area. The shapes come from
OpenStreetMap (way ids below), so a "route" can borrow a stretch of another piste, exactly as the official
list does: Francolini (6), for example, starts on the Panoramica at Sommo Alto.

Each row: id, number on the sign, name, colour, zone, route (way ids, top to bottom), core (the ways that
belong to this piste alone), and optional extras: kind = piste | baby | park, aka = other name in use.
"""

ZONES = [
    ("costa", "Costa & Ortesino"),
    ("grande", "Sommo Alto & Fondo Grande"),
    ("serrada", "Serrada"),
    ("piccolo", "Fondo Piccolo"),
    ("coe", "Passo Coe & Plaut"),
    ("fiorentini", "Costa d'Agra & Fiorentini"),
    ("lavarone", "Lavarone"),
]

PISTES = [
    # Costa & Ortesino
    ("1", "1", "Maso Spilzi", "blue", "costa", [96887652], [96887652]),
    ("1b", "1b", "Mora - Costa", "blue", "costa", [96887650, 96887652], [96887650]),
    ("1c", "1c", "Mora - Ortesino", "blue", "costa", [96887656, 96887649], [96887656]),
    ("2", "2", "Dosso della Madonna 1", "blue", "costa", [1267916038], [1267916038]),
    ("3", "3", "Dosso della Madonna 2", "red", "costa", [97177173], [97177173]),
    ("4", "4", "Ortesino", "red", "costa", [96887654], [96887654]),
    ("5", "5", "Stella d'Italia", "blue", "costa", [96887649], [96887649]),
    ("5b", "5b", "Stella d'Italia facile", "blue", "costa", [96887649, 96887657, 262016853, 96887649], [262016853]),
    ("bc", "", "Baby Costa", "blue", "costa", [1105237472], [1105237472], {"kind": "baby"}),
    # Sommo Alto & Fondo Grande
    ("6", "6", "Francolini", "red", "grande", [96887651, 96887657], [96887657]),
    ("7", "7", "Baby Fondo Grande", "blue", "grande", [96887658], [96887658], {"kind": "baby"}),
    ("8", "8", "Salizzona", "red", "grande", [50824057], [50824057]),
    ("9", "9", "Panoramica", "red", "grande", [96887651, 96887657, 96887653], [96887651, 96887653]),
    ("9b", "9b", "Sommo Alto - Fondo Piccolo", "blue", "grande", [97177046, 182261362, 1365099366, 753257664], [97177046]),
    ("10", "10", "Martinella Nord", "black", "grande", [128666993, 97158610], [97158610]),
    ("10b", "10b", "Agonistica", "black", "grande", [327412034, 97158610], [327412034]),
    ("bg", "", "Campo Scuola Fondo Grande", "blue", "grande", [1105237477, 1105237476], [1105237476], {"kind": "baby"}),
    # Serrada
    ("11", "11", "Pra Grant", "red", "serrada", [128666994, 1365099361, 50364579, 128666994, 50364566], [50364579, 50364566]),
    ("12", "12", "Serrada", "blue", "serrada", [128666994], [128666994]),
    ("13", "13", "Slalom Toll", "red", "serrada", [128666994, 50364568], [50364568]),
    ("bs", "", "Baby Serrada", "blue", "serrada", [1365099379], [1365099379], {"kind": "baby"}),
    # Fondo Piccolo
    ("14a", "14a", "Martinella - Fondo Piccolo", "blue", "piccolo", [128666993], [128666993]),
    ("14b", "14b", "Fondo Piccolo - Fondo Grande", "blue", "piccolo", [753260225, 753260224, 50823793, 751660322], [50823793]),
    ("15", "15", "Cima Spill", "red", "piccolo", [50823788], [50823788]),
    ("15b", "15b", "Cima Spill facile", "blue", "piccolo", [327412033, 96821947], [327412033]),
    ("16", "16", "Trugalait", "red", "piccolo", [96821947], [96821947]),
    ("16b", "16b", "Trugalait facile", "blue", "piccolo", [96821948, 50823791, 226563619], [96821948]),
    ("17", "17", "Cargaore", "blue", "piccolo", [50823791, 226563619], [50823791]),
    ("17c", "17c", "Cargaore facile", "blue", "piccolo", [50823790, 96823316, 226563619], [50823790]),
    ("18", "18", "Cengio Rosso", "red", "piccolo", [226563619], [226563619]),
    ("18b", "18b", "Mazinga Park", "blue", "piccolo", [50823786], [50823786], {"kind": "park"}),
    ("19", "19", "Passo Coe", "blue", "piccolo", [96823316, 226563619], [96823316]),
    ("20", "20", "Baby Fondo Piccolo", "blue", "piccolo", [751649420], [751649420], {"kind": "baby"}),
    # Passo Coe & Plaut
    ("21", "21", "Rainer", "red", "coe", [182261362, 1365099366, 753257664], [182261362]),
    ("22", "22", "Variante Rainer", "black", "coe", [226726733], [226726733]),
    ("23", "23", "Plaut", "blue", "coe", [182261367], [182261367]),
    ("23b", "23b", "Plaut - Bus de la Nef", "blue", "coe", [182261367, 258608505, 753257666, 753257667, 96823316, 226563619], [258608505, 753257666, 753257667]),
    ("23c", "23c", "Leite", "red", "coe", [211959294], [211959294]),
    ("23d", "23d", "Coe - Plaut", "blue", "coe", [753212324, 751803853, 182261369], [753212324, 751803853]),
    ("24", "24", "Termental", "blue", "coe", [182261369], [182261369]),
    ("24d", "24d", "Termental facile", "blue", "coe", [182261369, 1333760756], [1333760756]),
    ("25", "25", "Pioverna", "red", "coe", [1333763349, 182261361], [182261361]),
    ("25b", "25b", "Skiweg Costa d'Agra", "blue", "coe", [258608506], [258608506]),
    ("bp", "", "Baby Coe", "blue", "coe", [182261368], [182261368], {"kind": "baby"}),
    # Costa d'Agra & Fiorentini
    ("26", "26", "Val delle Lanze", "red", "fiorentini", [182261363], [182261363], {"aka": "Rives Rosso"}),
    ("26c", "26c", "Costa d'Agra - Piovernetta", "red", "fiorentini", [182261366, 182261361], [182261366]),
    ("27", "27", "Tre Sassi", "black", "fiorentini", [262016851, 752309589], [752309589]),
    ("27b", "27b", "Variante Tre Sassi", "blue", "fiorentini", [262016851], [262016851]),
    ("28", "28", "Coston", "red", "fiorentini", [96883660], [96883660], {"aka": "Dosso del Gallo"}),
    ("29", "29", "Larici", "red", "fiorentini", [96883651], [96883651]),
    ("30", "30", "Fiorentini", "red", "fiorentini", [751662241, 96883647], [751662241]),
    ("31", "31", "Coston - Fiorentini", "red", "fiorentini", [96883660, 96883647], [96883647]),
    # Lavarone: a separate ski area on the joint skipass, so a bonus page
    ("L5", "5", "Tablat", "red", "lavarone", [96579233], [96579233]),
    ("L6", "6", "Le Stock", "blue", "lavarone", [96579232], [96579232]),
    ("L7", "7", "Bertoldi", "blue", "lavarone", [96579231], [96579231]),
    ("L8", "8", "Sonneck", "blue", "lavarone", [96579235], [96579235]),
    ("L9", "9", "Prack", "blue", "lavarone", [1134821369], [1134821369]),
    ("L10", "10", "Ust", "red", "lavarone", [96579228], [96579228]),
    ("L11", "11", "Le Cogole", "blue", "lavarone", [278003886], [278003886]),
    ("L12", "12", "Skiweg Laghetto", "blue", "lavarone", [278118274], [278118274]),
    ("L13", "13", "Skiweg Vivaio", "blue", "lavarone", [278118280], [278118280]),
    ("L14", "14", "Skiweg Ninfea", "blue", "lavarone", [1482455857], [1482455857]),
    ("L16", "16", "Avez del Prinzep", "black", "lavarone", [24987937], [24987937]),
    ("L17", "17", "Torion", "blue", "lavarone", [181770817], [181770817]),
    ("L18", "18", "Rivetta", "red", "lavarone", [181514508], [181514508]),
    ("L19", "19", "Fratelle", "blue", "lavarone", [1021989350], [1021989350]),
    ("L21", "21", "Baby Rivetta", "blue", "lavarone", [278118272], [278118272], {"kind": "baby"}),
    ("L22", "22", "Vezzena", "blue", "lavarone", [103308853], [103308853]),
]

# Places to stop, and landmarks. Coordinates from OpenStreetMap buildings / Overture places.
HUTS = [
    ("L'Alpe", "costa", 11.1927, 45.9182), ("Maso Spilzi", "costa", 11.1980, 45.9177),
    ("Malga Ortesino", "costa", 11.2053, 45.8983), ("Igloo Ski Bar", "costa", 11.2070, 45.9007),
    ("Stella d'Italia", "grande", 11.1950, 45.8965), ("Conca d'Oro", "grande", 11.1918, 45.8926),
    ("Calkera", "grande", 11.1908, 45.8930), ("Sei Sottozero", "grande", 11.1907, 45.8916),
    ("Baita Tonda", "serrada", 11.1755, 45.8879), ("La Pendana", "serrada", 11.1575, 45.8911),
    ("La Baita", "piccolo", 11.1992, 45.8822), ("Ai Camini", "piccolo", 11.2064, 45.8806),
    ("Ski-Bar Schneider", "coe", 11.2179, 45.8766), ("La Stua", "coe", 11.2184, 45.8759),
    ("Osteria Coe", "coe", 11.2177, 45.8763),
    ("Baita Dos del Gal", "fiorentini", 11.2565, 45.8842), ("Baito Coston", "fiorentini", 11.2570, 45.8954),
    ("Chalet Monte Coston", "fiorentini", 11.2574, 45.8998),
    ("Chalet Tablat", "lavarone", 11.2639, 45.9497), ("Tana Incantata", "lavarone", 11.2760, 45.9502),
    ("Chalet Cimone", "lavarone", 11.2841, 45.9545), ("Baita del Neff", "lavarone", 11.3174, 45.9548),
    ("Malga Rivetta", "lavarone", 11.3135, 45.9590),
]
SIGHTS = [("Forte Sommo Alto", 11.2005, 45.8919), ("Base Tuono", 11.2316, 45.8711)]
PEAKS = ["Dosso delle Somme", "Monte Maronia", "Monte Pioverna", "Monte Coston", "Costa D'Agra", "Monte Durer",
         "Monte Campomolon", "Monte Toraro", "Dosso Cristina"]
VILLAGES = {"Folgaria": "Folgaria", "Costa di Folgaria": "Costa", "Serrada": "Serrada", "Francolini": "Francolini",
            "Fondo Grande": "Fondo Grande", "Fondo Piccolo": "Fondo Piccolo", "Carbonare": "Carbonare",
            "San Sebastiano": "San Sebastiano", "Bertoldi": "Bertoldi", "Gionghi": "Lavarone",
            "Lusérn - Luserna": "Luserna", "Villaggio Fiorentini": "Fiorentini", "Mezzomonte": "Mezzomonte"}

# Drawn faintly on the map but never collected.
SKIP = {772395462, 336223005}
