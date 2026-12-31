/**
 * Trie la récolte de scripts/lieux-recolte.mjs et écrit les lieux de l'écran « Explorer » :
 * public/carte/<île>.json, et leur date et leur nombre dans src/content/carte/detail.json.
 * Sans réseau : node scripts/lieux.mjs
 *
 * Ordre de confiance : OpenStreetMap, puis scripts/lieux-ajoutes.json (relevés à la main, avec leur source), Wikidata, Overture Maps.
 * Un même lieu vu par plusieurs sources n'est gardé qu'une fois, complété par les autres.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';

const lire = (f) => JSON.parse(readFileSync(f, 'utf8'));
const SORTES = lire('src/content/carte/sortes.json');
const detail = lire('src/content/carte/detail.json');
const court = (s, n = 160) => (s ? String(s).trim().slice(0, n) || undefined : undefined);
const web = (s) => (s && /^https?:\/\/[^\s]+$/i.test(s) ? s : undefined);

// ---------- OpenStreetMap ----------

/** Pour chaque clé, dans l'ordre : valeur → sorte. « * » prend le reste. Précédée de « ? », la sorte se passe de nom. */
const OSM = [
  ['tourism', { hotel: 'hotel', guest_house: 'guest_house', hostel: 'hostel', motel: 'motel', apartment: 'apartment', chalet: 'chalet', camp_site: 'camp_site', caravan_site: 'camp_site', resort: 'resort', wilderness_hut: 'refuge', alpine_hut: 'refuge' }],
  ['leisure', { resort: 'resort' }],
  ['amenity', { restaurant: 'restaurant', cafe: 'cafe', fast_food: 'fast_food', bar: 'bar', pub: 'pub', biergarten: 'bar', ice_cream: 'ice_cream', food_court: 'food_court', nightclub: 'boite', marketplace: 'marketplace', dive_centre: 'dive_centre', scuba_diving: 'dive_centre', boat_rental: 'boat_rental', marae: 'marae' }],
  ['shop', { scuba_diving: 'scuba_diving' }],
  ['sport', { scuba_diving: 'scuba_diving', snorkeling: 'snorkeling', surfing: 'surf', kitesurfing: 'nautique', windsurfing: 'nautique', canoe: 'nautique', sailing: 'nautique', free_flying: 'parapente', golf: 'golf', equestrian: 'cheval', karting: 'quad' }],
  ['tourism', { viewpoint: '?viewpoint' }],
  ['waterway', { waterfall: '?waterfall' }],
  ['tourism', { museum: 'museum', gallery: 'gallery', aquarium: 'aquarium', zoo: 'zoo', theme_park: 'theme_park', artwork: 'artwork', picnic_site: '?picnic_site' }],
  ['historic', { archaeological_site: 'archaeological_site', marae: 'marae', monument: 'monument', memorial: 'memorial', ruins: 'ruins', wreck: 'wreck', légende: 'legende', '*': 'historique' }],
  ['natural', { beach: '?beach', peak: 'peak', volcano: 'peak', hill: 'peak', cave_entrance: 'cave_entrance', spring: 'spring', hot_spring: 'spring' }],
  ['leisure', { garden: 'garden', park: 'park', nature_reserve: 'nature_reserve', beach_resort: 'beach_resort', marina: 'marina', water_park: 'theme_park', horse_riding: 'cheval', golf_course: 'golf', bathing_place: 'beach', picnic_table: '?picnic_site', slipway: '?mise_a_eau', dance: 'danse', bowling_alley: 'quad', escape_game: 'quad', amusement_arcade: 'quad', miniature_golf: 'golf', adult_gaming_centre: 'quad' }],
  ['man_made', { lighthouse: 'lighthouse', observatory: 'observatory', pier: 'ponton' }],
  ['amenity', { theatre: 'spectacle', cinema: 'cinema', arts_centre: 'culture', dancing_school: 'danse', spa: 'spa', public_bath: 'piscine', sailing_school: 'nautique', place_of_worship: 'culte' }],
  ['shop', { massage: 'spa', tattoo: 'tatouage' }],
  ['healthcare', { dentist: 'dentist' }],
  ['amenity', { pharmacy: '?pharmacy', atm: '?atm', fuel: '?fuel', drinking_water: '?drinking_water', toilets: '?toilets', shower: '?shower', charging_station: '?recharge', hospital: 'hospital', clinic: 'clinic', dentist: 'dentist', doctors: 'doctors', bank: 'bank', bureau_de_change: 'change', post_office: 'post_office', police: 'police', car_rental: 'car_rental', bicycle_rental: 'bicycle_rental', motorcycle_rental: 'motorcycle_rental', ferry_terminal: 'ferry_terminal', taxi: 'taxi', bus_station: 'bus', parking: 'parking', laundry: 'laundry' }],
  ['aeroway', { aerodrome: 'aerodrome', helipad: 'heliport', heliport: 'heliport' }],
  ['shop', {
    supermarket: 'supermarket', convenience: 'convenience', general: 'convenience', kiosk: 'convenience', bakery: 'bakery', pastry: 'patisserie', confectionery: 'patisserie', chocolate: 'patisserie',
    clothes: 'mode', boutique: 'mode', fabric: 'mode', tailor: 'mode', fashion: 'mode', shoes: 'chaussures', bag: 'accessoires', fashion_accessories: 'accessoires', watches: 'bijoux', jewelry: 'bijoux', pearls: 'bijoux', gift: 'souvenirs', craft: 'artisanat', art: 'gallery', florist: 'fleurs', cosmetics: 'beaute', perfumery: 'beaute',
    sports: 'sport_magasin', outdoor: 'sport_magasin', surf: 'sport_magasin', fishing: 'sport_magasin', bicycle: 'sport_magasin', bicycle_rental: 'bicycle_rental', electronics: 'electronique', mobile_phone: 'electronique', computer: 'electronique', hifi: 'electronique', appliance: 'maison', books: 'livres', stationery: 'livres', newsagent: 'livres', toys: 'jouets',
    hardware: 'maison', doityourself: 'maison', furniture: 'maison', interior_decoration: 'maison', garden_centre: 'maison', houseware: 'maison', lighting: 'maison', tiles: 'maison', trade: 'maison', paint: 'maison', kitchen: 'maison', bed: 'maison', carpet: 'maison', greengrocer: 'primeur', farm: 'primeur', seafood: 'poissonnerie', butcher: 'alimentation', deli: 'alimentation', cheese: 'alimentation', health_food: 'alimentation', coffee: 'alimentation', tea: 'alimentation', frozen_food: 'alimentation', beverages: 'vins', alcohol: 'vins', wine: 'vins',
    mall: 'centre_commercial', department_store: 'centre_commercial', wholesale: 'alimentation', variety_store: 'boutique', second_hand: 'occasion', charity: 'occasion', antiques: 'occasion', optician: 'optique', tobacco: 'tabac', 'e-cigarette': 'tabac', pet: 'animalerie', car: 'vehicules', car_parts: 'vehicules', tyres: 'garage', motorcycle: 'vehicules', boat: 'vehicules', car_repair: 'garage', motorcycle_repair: 'garage', hairdresser: 'coiffeur', beauty: 'coiffeur', laundry: 'laundry', dry_cleaning: 'laundry', travel_agency: 'agence_voyage', ticket: 'agence_voyage', copyshop: 'imprimerie', printing: 'imprimerie', photo: 'evenement', funeral_directors: 'bureau', money_lender: 'bank', medical_supply: 'sante', vacant: null, '*': 'boutique',
  }],
  ['craft', { distillery: 'distillerie', brewery: 'distillerie', winery: 'distillerie', caterer: 'traiteur', handicraft: 'artisanat', pottery: 'artisanat', jeweller: 'bijoux', sculptor: 'artisanat', tailor: 'mode', dressmaker: 'mode', boatbuilder: 'artisanat', photographer: 'evenement', '*': 'artisan' }],
  ['healthcare', { hospital: 'hospital', clinic: 'clinic', pharmacy: 'pharmacy', doctor: 'doctors', '*': 'sante' }],
  ['office', { guide: 'excursion', tourism: 'information', travel_agent: 'agence_voyage', transport: 'compagnie', airline: 'compagnie', government: 'administration', diplomatic: 'administration', association: 'association', ngo: 'association', estate_agent: 'immobilier', educational_institution: 'ecole', '*': 'bureau' }],
  ['amenity', { community_centre: 'salle', social_centre: 'salle', events_venue: 'salle', townhall: 'mairie', school: 'ecole', kindergarten: 'ecole', college: 'ecole', university: 'ecole', driving_school: 'ecole', music_school: 'ecole', language_school: 'ecole', library: 'bibliotheque', veterinary: 'veterinaire', car_wash: 'lavage', fire_station: 'pompiers', courthouse: 'administration', harbourmaster: 'administration', grave_yard: 'cimetiere', social_facility: 'association', internet_cafe: 'bureau' }],
  ['club', { '*': 'association' }],
  ['tourism', { attraction: 'attraction', information: 'information', yes: 'attraction' }],
  ['leisure', { swimming_pool: 'piscine', playground: '?park', sports_centre: 'sport', sports_hall: 'sport', stadium: 'sport', pitch: 'sport', track: 'sport', fitness_centre: 'sport', fitness_station: 'sport' }],
  ['seamark:type', { anchorage: 'baie', harbour: 'marina', wreck: 'wreck' }],
  ['route', { hiking: 'randonnee', foot: 'randonnee', bicycle: 'randonnee', mtb: 'randonnee' }],
  ['highway', { path: 'sentier', footway: 'sentier', track: 'sentier' }],
  ['place', { islet: 'motu' }],
  ['mountain_pass', { yes: 'crete' }],
  ['natural', { bay: 'baie', cape: 'pointe', peninsula: 'pointe', isthmus: 'pointe', strait: 'passe', reef: 'recif', shoal: 'recif', valley: 'vallee', ridge: 'crete', arete: 'crete', saddle: 'crete', plateau: 'plateau', rock: 'rocher', stone: 'rocher', arch: 'rocher', cliff: 'falaise', tree: 'arbre' }],
  ['water', { lake: 'lac', lagoon: 'lac', pond: 'lac', river: 'riviere' }],
];

function sorteOsm(t, nom) {
  for (const [cle, valeurs] of OSM) {
    for (const v of (t[cle] ?? '').split(';').map((x) => x.trim()).filter(Boolean)) {
      const s = v in valeurs ? valeurs[v] : valeurs['*'];
      if (s && (nom || s.startsWith('?'))) return s.replace('?', '');
    }
  }
  return null;
}

function lieuOsm(el) {
  const t = el.tags ?? {};
  const lat = el.lat ?? el.center?.lat;
  const lng = el.lon ?? el.center?.lon;
  if (lat === undefined || t.disused === 'yes' || t.abandoned === 'yes' || /^(private|no)$/.test(t.access ?? '')) return null;
  const nom = court(t['name:fr'] ?? t.name ?? t['seamark:name'], 90);
  let sorte = sorteOsm(t, nom);
  if (!sorte) return null;
  if (sorte === 'attraction' && /^marae\b/i.test(nom)) sorte = 'marae';
  return {
    id: el.type[0] + el.id,
    genre: SORTES[sorte][0],
    sorte,
    nom,
    lat: +lat.toFixed(6),
    lng: +lng.toFixed(6),
    tel: court(t.phone ?? t['contact:phone'] ?? t['contact:mobile'], 40),
    site: web(court(t.website ?? t['contact:website'] ?? t.url ?? t['contact:facebook'], 300)),
    horaires: court(t.opening_hours, 120),
    cuisine: court(t.cuisine, 80),
    etoiles: /^[1-5]$/.test(t.stars ?? '') ? Number(t.stars) : undefined,
    adresse: court([[t['addr:housenumber'], t['addr:street']].filter(Boolean).join(' '), t['addr:city']].filter(Boolean).join(', ')),
    altitude: /^\d+(\.\d+)?$/.test(t.ele ?? '') ? Math.round(Number(t.ele)) : undefined,
    autres: [t.name, t.alt_name, t.old_name, t['name:ty'], t['name:en'], t.official_name].filter(Boolean),
  };
}

// ---------- Overture Maps ----------

/** Rubrique d'Overture → sorte. On cherche la plus précise, puis on remonte vers la plus générale. */
const OVERTURE = {
  bed_and_breakfast: 'guest_house', cabin: 'chalet', cottage: 'chalet', lodge: 'guest_house', campground: 'camp_site', hostel: 'hostel', hotel: 'hotel', motel: 'motel', holiday_rental_home: 'apartment', service_apartment: 'apartment', resort: 'resort', lodging: 'logement',
  bar: 'bar', lounge: 'bar', brewery: 'distillerie', distillery: 'distillerie', bakery: 'bakery', cafe: 'cafe', coffee_shop: 'cafe', tea_room: 'cafe', smoothie_juice_bar: 'cafe', bubble_tea_shop: 'cafe', chocolatier: 'patisserie', dessert_shop: 'patisserie', ice_cream_shop: 'ice_cream', fast_food_restaurant: 'fast_food', food_truck_stand: 'fast_food', sandwich_shop: 'fast_food', delicatessen: 'alimentation', food_and_drink: 'restaurant',
  museum: 'museum', art_gallery: 'gallery', aquarium: 'aquarium', zoo: 'zoo', wildlife_sanctuary: 'nature_reserve', amusement_park: 'theme_park', dance_club: 'boite', movie_theater: 'cinema', performing_arts_venue: 'spectacle', arcade: 'quad', stadium_arena: 'sport', observatory: 'observatory', gaming_venue: 'quad', arts_and_entertainment: 'spectacle',
  cultural_center: 'culture', lighthouse: 'lighthouse', monument: 'monument', historic_site: 'lieu_dit', place_of_worship: 'culte', religious_organization: 'culte',
  beach: 'beach', cave: 'cave_entrance', waterfall: 'waterfall', lake: 'lac', river: 'riviere', mountain: 'peak', nature_reserve: 'nature_reserve', garden: 'garden', marina: 'marina', pier: 'ferry_terminal', bridge: 'attraction', geographic_entities: 'lieu_dit',
  park: 'park', water_park: 'theme_park', bike_rental: 'bicycle_rental', scooter_rental: 'motorcycle_rental', boat_rental_and_training: 'boat_rental', canoe_and_kayak_hire_service: 'nautique', jet_skis_rental: 'nautique', hiking_trail: 'randonnee', dance_studio: 'danse', diving_center: 'dive_centre', diving_instruction: 'dive_centre', golf_course: 'golf', horseback_riding_service: 'cheval', laser_tag: 'quad', go_kart_club: 'quad', sky_diving: 'parapente', swimming_pool: 'piscine', fishing: 'peche', fishing_club: 'peche', snorkeling: 'snorkeling', surfing: 'surf', water_sport: 'nautique', sport_league: 'sport', sport_or_fitness_facility: 'sport', sport_or_recreation_club: 'sport', sport_team: 'sport', recreational_equipment_rental: 'nautique', sports_and_recreation: 'sport',
  convenience_store: 'convenience', department_store: 'centre_commercial', shopping_mall: 'centre_commercial', clothing_store: 'mode', fashion_and_apparel_store: 'mode', fashion_boutique: 'mode', eyewear_store: 'optique', fashion_accessories_store: 'accessoires', luggage_store: 'accessoires', jewelry_store: 'bijoux', shoe_store: 'chaussures', swimwear_store: 'maillots', grocery_store: 'supermarket', superstore: 'supermarket', fishmonger: 'poissonnerie', liquor_store: 'vins', patisserie_cake_shop: 'patisserie', tobacco_shop: 'tabac', smoke_and_vape_store: 'tabac', produce_store: 'primeur', food_and_beverage_store: 'alimentation', farmers_market: 'marketplace', market: 'marketplace', second_hand_store: 'occasion', pet_store: 'animalerie', arts_crafts_and_hobby_store: 'artisanat', fabric_store: 'mode', books_music_and_video_store: 'livres', bookstore: 'livres', duty_free_store: 'souvenirs', gift_shop: 'souvenirs', souvenir_store: 'souvenirs', educational_supply_store: 'livres', electronics_store: 'electronique', flowers_and_gifts_store: 'fleurs', hardware_home_and_garden_store: 'maison', party_supply_store: 'boutique', personal_care_and_beauty_store: 'beaute', pharmacy: 'pharmacy', sporting_goods_store: 'sport_magasin', toy_store: 'jouets', vehicle_parts_store: 'vehicules', vehicle_dealer: 'vehicules', shopping: 'boutique',
  hospital: 'hospital', emergency_or_urgent_care_facility: 'hospital', dental_clinic: 'dentist', family_practice: 'doctors', doctors_office: 'doctors', outpatient_care_facility: 'sante', health_care: 'sante',
  veterinary_care: 'veterinaire', animal_or_pet_service: 'veterinaire', barber: 'coiffeur', tattoo_and_piercing: 'tatouage', personal_or_beauty_service: 'coiffeur', massage_therapy: 'spa', spa: 'spa', wellness_service: 'sante', food_service: 'traiteur', caterer: 'traiteur', personal_chef: 'traiteur', lifestyle_services: 'sante',
  farm: 'ferme', manufacturer: 'artisan', ferry_boat_company: 'compagnie', event_or_party_service: 'evenement', day_care_preschool: 'ecole', atm: 'atm', bank_or_credit_union: 'bank', currency_exchange: 'change', home_service: 'artisan', sewing_and_alterations: 'mode', building_or_construction_service: 'artisan', laundry_service: 'laundry', laundromat: 'laundry', photography_service: 'evenement', printing_service: 'imprimerie', real_estate_service: 'immobilier', car_rental_service: 'car_rental', rv_rental_service: 'car_rental', motorcycle_rental_service: 'motorcycle_rental', rental_service: 'bureau', post_office: 'post_office', services_and_business: 'bureau',
  airline: 'compagnie', airport: 'aerodrome', airport_terminal: 'aerodrome', airport_shuttle: 'taxi', gas_station: 'fuel', taxi_service: 'taxi', parking: 'parking', luggage_storage: 'consigne', travel_service: 'agence_voyage', tour_operator: 'excursion', boat_tour: 'sortie_bateau', whale_watching_tour: 'baleines', automotive_service: 'garage', car_wash: 'lavage', boat_service: 'garage', motorcycle_service: 'garage', vehicle_service: 'garage', ferry_service: 'compagnie', travel_and_transportation: 'bureau',
  town_hall: 'mairie', police_station: 'police', fire_station: 'pompiers', public_plaza: 'place', government_office: 'administration', courthouse: 'administration', civic_organization: 'association', social_or_community_service: 'association', community_and_government: 'administration', library: 'bibliotheque', cooking_school: 'atelier', art_school: 'atelier', education: 'ecole',
};
const CUISINES = { pizza_restaurant: 'pizza', chinese_restaurant: 'chinese', japanese_restaurant: 'japanese', sushi_restaurant: 'sushi', italian_restaurant: 'italian', french_restaurant: 'french', burger_restaurant: 'burger', barbecue_restaurant: 'barbecue', polynesian_restaurant: 'polynesian', seafood_restaurant: 'seafood', steakhouse: 'steak_house', asian_restaurant: 'asian', pancake_house: 'crepe', american_restaurant: 'american', vietnamese_restaurant: 'vietnamese', chicken_restaurant: 'chicken', salad_bar: 'salad', ice_cream_shop: 'ice_cream', smoothie_juice_bar: 'juice' };
/** Le nom en dit parfois plus que la rubrique, surtout pour les pages sans rubrique précise. */
const PAR_NOM = [
  [/^marae\b/i, 'marae'], [/\bmusée\b|\bmuseum\b/i, 'museum'], [/^r[ée]sidence\b/i, 'residence'], [/belv[ée]d[èe]re|lookout|view ?point|watch point/i, 'viewpoint'], [/^(mont|mt\.?|mount|pic)\s/i, 'peak'], [/^plage\b|^(?!.*\b(resort|hotel|house|villa|bar|snack|lodge)\b).*\bbeach$/i, 'beach'], [/cascade|waterfall/i, 'waterfall'],
  [/^vall[ée]e\b|\bvalley$/i, 'vallee'], [/^(baie|bay)\b|\bbay$/i, 'baie'], [/^passe\b|\bpass$/i, 'passe'], [/^plateau\b/i, 'plateau'], [/^motu\b/i, 'motu'], [/^marina\b/i, 'marina'], [/^phare\b/i, 'lighthouse'], [/\bsurf school\b|[ée]cole de surf/i, 'surf'], [/parapente/i, 'parapente'], [/plong[ée]e|\bdiving\b/i, 'dive_centre'], [/whale|baleine/i, 'baleines'],
  [/perl(e|es|i[èe]re)\b|\bpearls?\b/i, 'bijoux'], [/ tours?\b|excursion|safari/i, 'excursion'], [/snack|roulotte|food ?truck/i, 'fast_food'], [/restaurant/i, 'restaurant'], [/pension\b|fare\b.*lodge/i, 'guest_house'], [/tattoo|tatau|tatouage/i, 'tatouage'], [/v[ée]t[ée]rinaire/i, 'veterinaire'], [/^[ée]cole\b|^coll[èe]ge\b|^lyc[ée]e\b/i, 'ecole'], [/immo(bilier)?\b/i, 'immobilier'], [/^appartement\b/i, 'apartment'], [/^march[ée]\b/i, 'marketplace'], [/dolphin|dauphin/i, 'sortie_bateau'], [/garden|jardin/i, 'garden'], [/^lac\b/i, 'lac'], [/souffleur|grottes?\b|vague de/i, 'attraction'], [/magasin|market/i, 'convenience'],
];
const VAGUES = new Set(['historic_site', 'geographic_entities', 'arts_and_entertainment', 'sports_and_recreation', 'mountain', 'travel_and_transportation', undefined]);

function sorteOverture(x, nom) {
  const h = x.taxonomy?.hierarchy ?? [];
  if (VAGUES.has(h.at(-1))) {
    const s = PAR_NOM.find(([re]) => re.test(nom))?.[1];
    if (s) return s;
  }
  for (const c of [...h].reverse()) if (OVERTURE[c]) return OVERTURE[c];
  return 'bureau';
}

function lieuOverture(x) {
  const nom = court(x.names?.primary?.normalize('NFKC').replace(/\s+/g, ' '), 90);
  if (!nom || (x.confidence ?? 0) < 0.2 || /closed/.test(x.operating_status ?? '')) return null;
  // Épingles posées ici par erreur depuis un autre pays.
  if (/[^\p{Script=Latin}\p{Script=Common}\p{Script=Inherited}]/u.test(nom) || (x.addresses?.[0]?.country ?? 'PF') !== 'PF') return null;
  // « Bora Bora, French Polynesia » : la page d'une île ou d'une région, pas un lieu.
  if (VAGUES.has(x.taxonomy?.primary) || x.taxonomy?.hierarchy?.[0] === 'geographic_entities') if (mots(nom).every((m) => CREUX.has(m) && !['plage', 'beach'].includes(m))) return null;
  const sorte = sorteOverture(x, nom);
  const a = x.addresses?.[0];
  return {
    id: 'o' + x.id.replaceAll('-', '').slice(0, 16),
    genre: SORTES[sorte][0],
    sorte,
    nom,
    lat: +x.lat.toFixed(6),
    lng: +x.lng.toFixed(6),
    tel: court(x.phones?.[0], 40),
    site: web(x.websites?.[0]) ?? web(x.socials?.[0]),
    cuisine: x.taxonomy ? CUISINES[x.taxonomy.primary] : undefined,
    adresse: court([a?.freeform?.trim(), a?.locality?.trim()].filter(Boolean).filter((v, i, l) => l.indexOf(v) === i).join(', ')),
    incertain: x.confidence < 0.5 || undefined,
    autres: [],
  };
}

// ---------- Wikidata ----------

const WIKIDATA = { musée: 'museum', "musée d'art": 'museum', 'maison-musée': 'museum', église: 'culte', cathédrale: 'culte', chapelle: 'culte', 'temple protestant': 'culte', 'temple mormon': 'culte', "chute d'eau": 'waterfall', motu: 'motu', phare: 'lighthouse', marché: 'marketplace', 'salle de cinéma': 'cinema', 'terrain de golf': 'golf', 'site archéologique': 'archaeological_site', marae: 'marae', 'spot de surf': 'surf', jardin: 'garden', arboretum: 'garden', 'monument aux morts': 'memorial', fort: 'historique', 'observatoire astronomique': 'observatory', "maison d'hôtes": 'guest_house', auberge: 'hostel', hôtel: 'hotel', plage: 'beach', 'passe récifale': 'passe', cimetière: 'cimetiere' };
function lieuWikidata(x) {
  const sorte = WIKIDATA[x.tLabel];
  const nom = court(x.fr ?? x.ty ?? x.en, 90);
  const p = /Point\(([-\d.]+) ([-\d.]+)\)/.exec(x.c);
  if (!sorte || !nom || !p) return null;
  return { id: 'q' + x.x.split('/Q')[1], genre: SORTES[sorte][0], sorte, nom, lat: +(+p[2]).toFixed(6), lng: +(+p[1]).toFixed(6), autres: [x.ty, x.en].filter(Boolean) };
}

// ---------- Réunion ----------

/** Mots qui ne distinguent pas deux lieux voisins : langue, sorte de lieu, nom de l'île. */
const CREUX = new Set('de du des d la le les l et a au aux the of and in at chez by pk plage beach playa publique public tahiti moorea huahine raiatea tahaa bora borabora maupiti rangiroa fakarava tikehau nuku hiva oa polynesie polynesia polynesian francaise french restaurant snack hotel pension magasin boutique shop store mont mount mt pic belvedere lookout point pointe marae musee museum ile island officiel eglise church temple cascade waterfall resort spa lodge guesthouse villa fare vallee valley baie bay motu marina ecole primaire'.split(' '));
const mots = (t) => t.normalize('NFD').replace(/[\u0300-\u036fʻʼ’‘'`"]/g, '').toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
const cles = (l) => [l.nom, ...l.autres].filter(Boolean).map((n) => { const m = mots(n); const f = m.filter((x) => !CREUX.has(x)); return { tout: m.join(''), forts: new Set(f) }; });
const metres = (a, b) => Math.hypot((a.lat - b.lat) * 111_320, (a.lng - b.lng) * 111_320 * Math.cos((a.lat * Math.PI) / 180));
const GRANDS = new Set(['peak', 'vallee', 'baie', 'sentier', 'randonnee', 'lac', 'plateau', 'golf', 'recif', 'motu', 'aerodrome', 'passe', 'riviere']);

function memeNom(a, b) {
  for (const x of a) for (const y of b) {
    if (x.tout === y.tout) return 2;
    if (!x.forts.size || !y.forts.size) continue;
    const [p, g] = x.forts.size <= y.forts.size ? [x.forts, y.forts] : [y.forts, x.forts];
    if ([...p].every((m) => g.has(m)) && [...p].join('').length > 3) return p.size === g.size ? 2 : 1;
  }
  return 0;
}
/** La même page Facebook épinglée à plusieurs endroits. */
const memePage = (a, b) => b.id[0] === 'o' && a.site === b.site && /facebook\.com\/\d+$/.test(a.site ?? '') && memeNom(a.cles, b.cles) === 2;
function meme(a, b) {
  const d = metres(a, b);
  if (memePage(a, b)) return true;
  if (d > 3000 && !a.approx && !b.approx) return false;
  if (!a.nom || !b.nom) return a.sorte === b.sorte && d < 45;
  const n = memeNom(a.cles, b.cles);
  if (!n) return false;
  const proches = a.genre === b.genre;
  const grand = a.sorte === b.sorte && GRANDS.has(a.sorte);
  // Deux points relevés avec soin par OpenStreetMap et portant le même nom sont souvent deux lieux (deux agences, deux églises).
  if (a.id[0] !== 'o' && b.id[0] !== 'o') return n === 2 && (a.sorte === b.sorte ? d < (grand ? 1500 : 220) : proches && d < 60);
  if (a.approx || b.approx) return n === 2 && proches;
  return n === 2 ? d < (proches ? (a.sorte === 'beach' && b.sorte === 'beach' ? 3000 : grand ? 1500 : 600) : 80) : d < (proches ? (a.sorte === 'beach' && b.sorte === 'beach' ? 500 : 120) : 40);
}

const richesse = (l) => ['tel', 'site', 'horaires', 'cuisine', 'adresse', 'etoiles', 'altitude', 'nom'].filter((k) => l[k]).length;
const RANG = { n: 0, w: 0, r: 0, m: 1, q: 2, o: 3 };

function reunir(liste) {
  const gardes = [];
  for (const l of liste.sort((a, b) => RANG[a.id[0]] - RANG[b.id[0]] || Number(!!a.approx) - Number(!!b.approx) || richesse(b) - richesse(a) || a.id.localeCompare(b.id))) {
    l.cles = cles(l);
    const deja = gardes.find((g) => meme(g, l));
    if (!deja) {
      gardes.push(l);
      continue;
    }
    if (deja.id[0] === 'o' && !l.approx && metres(deja, l) > 1500) deja.approx = true;
    for (const k of ['tel', 'site', 'cuisine', 'adresse']) deja[k] ??= l[k];
    if (l.nom && deja.nom && l.nom !== deja.nom) deja.cles.push(...l.cles);
    if (!l.incertain) delete deja.incertain;
  }
  return gardes.sort((a, b) => a.id.localeCompare(b.id));
}

/** Meta pose les pages sans adresse au milieu de la commune : au-delà de trois au même endroit, la position ne veut rien dire. */
function reperer(liste) {
  const piles = new Map();
  for (const l of liste) {
    const k = `${l.lat.toFixed(4)},${l.lng.toFixed(4)}`;
    piles.set(k, [...(piles.get(k) ?? []), l]);
  }
  for (const p of piles.values()) if (new Set(p.map((l) => mots(l.nom).join(''))).size > 3) for (const l of p) l.approx = true;
  return liste;
}

const osm = lire('recolte/osm.json');
const wikidata = lire('recolte/wikidata.json');
const overture = reperer(lire('recolte/overture.json').map(lieuOverture).filter(Boolean));
const ajoutes = existsSync('scripts/lieux-ajoutes.json') ? lire('scripts/lieux-ajoutes.json') : [];
const NOMS_ILES = new Set(Object.keys(detail.iles));
const vus = new Set();
let total = 0;
for (const [id, { cadre: [o, s, e, n] }] of Object.entries(detail.iles)) {
  const dedans = (l) => l.lng >= o && l.lng <= e && l.lat >= s && l.lat <= n;
  const tous = [
    ...osm[id].map(lieuOsm).filter(Boolean),
    ...ajoutes.filter(dedans).map((l) => ({ ...l, genre: SORTES[l.sorte][0], source: undefined, autres: [] })),
    ...wikidata[id].map(lieuWikidata).filter(Boolean),
    ...overture.filter(dedans).filter((l) => !NOMS_ILES.has(mots(l.nom).join(''))),
  ].filter((l) => !vus.has(l.id) && vus.add(l.id));
  // Raiatea et Tahaa partagent un lagon : un lieu ne va que sur la première des deux cartes qui le contient, sauf ceux d'OpenStreetMap.
  for (const l of osm[id]) vus.delete(l.type[0] + l.id);
  const lieux = reunir(tous);
  writeFileSync(`public/carte/${id}.json`, `[\n${lieux.map((l) => JSON.stringify({ ...l, cles: undefined, autres: undefined })).join(',\n')}\n]\n`);
  detail.iles[id].lieux = lieux.length;
  total += lieux.length;
  console.log(id, lieux.length, 'sur', tous.length);
}
detail.lieux_le = lire('recolte/version.json').recolte_le;
writeFileSync('src/content/carte/detail.json', JSON.stringify(detail, null, 1) + '\n');
console.log(total, 'lieux');
