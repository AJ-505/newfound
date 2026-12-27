import type { Medium } from '#/catalogue/vocabulary'

export interface PlaceInfo {
  city: string | null
  cityKey: string | null
  cityAliases: readonly string[]
  country: string | null
  countryKey: string | null
  countryAliases: readonly string[]
}

const MARK_RUN = /[\u0300-\u036f\u1ab0-\u1aff\u1dc0-\u1dff\ufe20-\ufe2f]/g
const MARK_ONE = /^[\u0300-\u036f\u1ab0-\u1aff\u1dc0-\u1dff\ufe20-\ufe2f]$/
const WORD_SPLIT = /[^\p{L}\p{N}]+/u

const EXTRA_FOLD: Readonly<Record<string, string>> = {
  ɓ: 'b',
  Ɓ: 'b',
  ɗ: 'd',
  Ɗ: 'd',
  ƙ: 'k',
  Ƙ: 'k',
  ƴ: 'y',
  Ƴ: 'y',
  ł: 'l',
  Ł: 'l',
  ø: 'o',
  Ø: 'o',
  đ: 'd',
  Đ: 'd',
  ð: 'd',
  Ð: 'd',
  ħ: 'h',
  Ħ: 'h',
  ı: 'i',
  '’': "'",
  '‘': "'",
  ʼ: "'",
  '‐': '-',
  '‑': '-',
  '‒': '-',
  '–': '-',
  '−': '-',
}

function foldChar(char: string): string {
  const mapped = EXTRA_FOLD[char]
  if (mapped !== undefined) return mapped
  if (MARK_ONE.test(char)) return char
  const lower = char.toLowerCase()
  const stripped = lower.normalize('NFD').replace(MARK_RUN, '')
  if (stripped.length === 1) return stripped
  if (stripped.length === 0) return char
  if (lower.length === 1) return lower
  return char
}

export function foldText(text: string): string {
  let simple = true
  for (let index = 0; index < text.length; index += 1) {
    const code = text.charCodeAt(index)
    if (code > 0x7e || (code >= 65 && code <= 90)) {
      simple = false
      break
    }
  }
  if (simple) return text
  let out = ''
  for (const char of text) {
    const code = char.codePointAt(0) ?? 0
    if (code < 128) {
      out += code >= 65 && code <= 90 ? String.fromCharCode(code + 32) : char
    } else {
      out += foldChar(char)
    }
  }
  return out
}

export function foldQuery(text: string): string {
  return foldText(text).replace(MARK_RUN, '')
}

export function wordsOf(text: string): string[] {
  const words: string[] = []
  for (const word of text.split(WORD_SPLIT)) {
    if (word.length > 0) words.push(word)
  }
  return words
}

export function normalizePhrase(text: string): string {
  return wordsOf(foldQuery(text)).join(' ')
}

export function titleCase(label: string): string {
  return label
    .split(' ')
    .map((word) => (word ? word.charAt(0).toUpperCase() + word.slice(1) : word))
    .join(' ')
}

const COUNTRIES: Readonly<Record<string, readonly string[]>> = {
  Nigeria: ['naija', '9ja', 'nija'],
  Ghana: ['gold coast'],
  Kenya: [],
  'South Africa': ['mzansi', 'rsa'],
  Ethiopia: ['habesha'],
  Tanzania: [],
  Uganda: [],
  Rwanda: [],
  Burundi: [],
  Senegal: [],
  'Ivory Coast': ['cote d ivoire', 'cote divoire'],
  Mali: [],
  'Burkina Faso': [],
  Cameroon: [],
  'DR Congo': [
    'drc',
    'dr congo',
    'democratic republic of the congo',
    'zaire',
    'congo kinshasa',
  ],
  Congo: ['republic of the congo', 'congo brazzaville'],
  Morocco: [],
  Algeria: [],
  Tunisia: [],
  Egypt: [],
  Zimbabwe: [],
  Zambia: [],
  Mozambique: [],
  Angola: [],
  Botswana: [],
  Namibia: [],
  Malawi: [],
  Somalia: [],
  Sudan: [],
  'South Sudan': [],
  Libya: [],
  'Sierra Leone': [],
  Liberia: [],
  Togo: [],
  Benin: [],
  Gambia: ['the gambia'],
  Guinea: [],
  'Guinea-Bissau': [],
  Niger: [],
  Chad: [],
  Gabon: [],
  'Equatorial Guinea': [],
  'Central African Republic': ['car'],
  Madagascar: [],
  Mauritius: [],
  Seychelles: [],
  'Cape Verde': ['cabo verde'],
  'Sao Tome and Principe': [],
  Comoros: [],
  Djibouti: [],
  Eritrea: [],
  Eswatini: ['swaziland'],
  Lesotho: [],
  Mauritania: [],
}

const CITY_GROUPS: ReadonlyArray<readonly [string, string]> = [
  [
    'Nigeria',
    'Lagos|Abuja|Port Harcourt|Ibadan|Kano|Enugu|Jos|Benin City|Kaduna|Abeokuta|Ogbomosho|Osogbo|Onitsha|Owerri|Calabar|Uyo|Warri|Ilorin|Akure|Asaba|Makurdi|Minna|Sokoto|Katsina|Maiduguri|Yola|Abakaliki|Awka|Nsukka|Nnewi|Zaria|Bauchi|Gombe|Lafia|Lokoja|Yenagoa|Otukpo|Umuahia|Eket|Ikom|Badagry|Lekki|Ikeja|Surulere|Ikorodu|Ota|Sagamu|Ado Ekiti|Owo|Ondo|Jalingo|Damaturu|Dutse|Birnin Kebbi|Gusau|Wukari|Gboko|Ogoja|Obudu|Sapele|Ughelli|Agbor|Ihiala|Okigwe|Orlu|Aba|Keffi|Bida|Suleja|Kontagora|Ikot Ekpene|Oron|Ile-Ife|Ilesa|Ijebu Ode|Iwo|Ede|Offa|Okene|Auchi|Ekpoma|Uromi|Igueben|Irrua|Kwale|Oleh|Ozoro|Patani|Bomadi|Otuoke|Oyo|Eruwa|Ilaro|Apapa|Yaba|Ebute Metta|Gbagada|Isolo|Festac|Shomolu|Bariga|Odogbolu|Ago-Iwoye|Ikenne|Iperu|Ogere|Mowe|Ibafo',
  ],
  [
    'Ghana',
    'Accra|Kumasi|Tamale|Cape Coast|Takoradi|Sekondi|Tema|Koforidua|Ho|Sunyani|Bolgatanga|Wa|Obuasi|Madina|Teshie|Nungua|Ashaiman|Kasoa|Winneba|Nkawkaw|Mampong|Yendi|Salaga|Bawku|Navrongo|Elmina|Axim|Tarkwa|Bibiani|Berekum|Techiman|Wenchi|Kintampo|Ejura|Konongo|Kpando|Hohoe|Aflao|Dzodze|Ada Foah',
  ],
  [
    'Ivory Coast',
    'Abidjan|Yamoussoukro|Bouake|San-Pedro|Korhogo|Daloa|Man|Gagnoa|Abengourou|Divo|Anyama|Agboville|Grand-Bassam|Dabou|Bingerville|Sassandra|Soubre|Issia|Vavoua|Seguela|Boundiali|Ferkessedougou|Bouna|Bondoukou|Tanda|Adzope|Akoupe|Tiassale|Lakota|Guitry|Fresco|Grand-Lahou|Jacqueville|Yopougon|Cocody|Treichville|Marcory|Koumassi|Abobo|Port-Bouet',
  ],
  [
    'Kenya',
    'Nairobi|Mombasa|Kisumu|Nakuru|Eldoret|Thika|Malindi|Kitale|Garissa|Nyeri|Machakos|Meru|Lamu|Kakamega|Kisii|Kericho|Naivasha|Nanyuki|Embu|Voi|Kilifi|Watamu|Bomet|Narok|Homa Bay|Migori|Bungoma|Busia|Kitengela|Ruiru|Kiambu|Limuru|Athi River|Kajiado|Kitui|Isiolo|Marsabit|Lodwar|Wajir|Mandera|Moyale|Nyahururu|Karatina|Kerugoya|Gilgil|Molo|Kabarnet|Iten|Kapenguria|Kapsabet|Mumias|Siaya|Bondo|Rongo',
  ],
  [
    'South Africa',
    'Johannesburg|Cape Town|Durban|Pretoria|Soweto|Gqeberha|Bloemfontein|East London|Pietermaritzburg|Polokwane|Mbombela|Kimberley|Rustenburg|Vereeniging|Sandton|Midrand|Alexandra|Umlazi|Khayelitsha|Stellenbosch|Tembisa|Katlehong|Soshanguve|Mamelodi|Randburg|Roodepoort|Krugersdorp|Benoni|Boksburg|Brakpan|Springs|Germiston|Alberton|Centurion|Potchefstroom|Klerksdorp|Welkom|Bethlehem|Newcastle|Ladysmith|Richards Bay|Empangeni|Ermelo|Witbank|Tzaneen|Thohoyandou|Musina|Mokopane|Louis Trichardt|Paarl|Wellington|Worcester|Ceres|Malmesbury|Saldanha|Hermanus|Swellendam|Mossel Bay|George|Knysna|Plettenberg Bay|Oudtshoorn|Upington|Kuruman|Springbok|Beaufort West|Graaff-Reinet|Cradock|Queenstown|Komani|Aliwal North|De Aar|Ga-Rankuwa|Mabopane|Brits|Hartbeespoort',
  ],
  [
    'Ethiopia',
    'Addis Ababa|Dire Dawa|Mekelle|Gondar|Bahir Dar|Hawassa|Jimma|Adama|Dessie|Harar|Jijiga|Shashamane|Bishoftu|Debre Birhan|Debre Markos|Nekemte|Gambela|Arba Minch|Sodo|Hosaena|Butajira|Welkite|Ambo|Kombolcha|Woldiya|Adigrat|Aksum|Shire|Humera|Lalibela|Dangla|Finote Selam|Chagni|Asosa|Mendi|Gimbi',
  ],
  [
    'Tanzania',
    'Dar es Salaam|Dodoma|Arusha|Mwanza|Zanzibar|Mbeya|Morogoro|Tanga|Moshi|Iringa|Kigoma|Tabora|Singida|Shinyanga|Musoma|Bukoba|Mtwara|Lindi|Songea|Sumbawanga|Njombe|Mafinga|Makambako|Mpanda|Geita|Sengerema|Bunda|Tarime|Muleba|Tukuyu|Kyela|Mbinga|Tunduru|Nachingwea|Liwale|Kilwa Masoko|Masasi|Newala',
  ],
  [
    'Uganda',
    'Kampala|Gulu|Lira|Mbarara|Jinja|Mbale|Entebbe|Masaka|Arua|Fort Portal|Kabale|Hoima|Soroti|Moroto|Mityana|Mukono|Iganga|Tororo|Kasese|Masindi|Nebbi|Kitgum|Adjumani|Yumbe|Koboko|Moyo|Pakwach|Apac|Dokolo|Kumi|Pallisa|Kamuli|Kayunga|Luwero|Nakasongola|Mubende|Kyenjojo|Ibanda|Ntungamo|Rukungiri|Kanungu|Kisoro|Bushenyi|Rakai|Mpigi|Wakiso',
  ],
  [
    'Rwanda',
    'Kigali|Huye|Gisenyi|Rubavu|Musanze|Muhanga|Nyagatare|Rwamagana|Kayonza|Ngoma|Kirehe|Bugesera|Nyanza|Ruhango|Kamonyi|Karongi|Nyamasheke|Rusizi|Nyabihu|Gicumbi|Burera|Gakenke|Rulindo|Byumba|Kibuye|Butare|Cyangugu|Kibungo',
  ],
  [
    'Burundi',
    'Bujumbura|Gitega|Muyinga|Ruyigi|Kayanza|Ngozi|Bururi|Rutana|Rumonge|Makamba|Cibitoke|Bubanza|Muramvya|Karuzi|Cankuzo|Kirundo',
  ],
  [
    'Senegal',
    'Dakar|Touba|Thies|Saint-Louis|Kaolack|Ziguinchor|Mbour|Rufisque|Tambacounda|Kolda|Louga|Diourbel|Fatick|Kaffrine|Kedougou|Sedhiou|Matam|Podor|Linguere|Bakel|Dagana|Richard Toll|Pikine|Guediawaye|Bargny|Diamniadio|Saly|Somone|Ngaparou|Joal|Fadiouth|Foundiougne|Sokone|Koungheul|Bignona|Oussouye|Cap Skirring',
  ],
  [
    'Mali',
    'Bamako|Sikasso|Segou|Mopti|Kayes|Timbuktu|Gao|Koutiala|Kidal|Djenne|San|Bla|Bougouni|Koulikoro|Kati|Kangaba|Yanfolila|Niono|Nioro du Sahel|Diema|Yelimane|Kita|Bafoulabe|Kenieba|Ouelessebougou|Dioila|Fana|Markala|Macina|Tenenkou|Youwarou|Bandiagara|Bankass|Koro|Douentza|Menaka|Ansongo|Bourem|Gourma-Rharous|Niafunke|Goundam|Dire',
  ],
  [
    'Burkina Faso',
    'Ouagadougou|Bobo-Dioulasso|Koudougou|Ouahigouya|Banfora|Kaya|Tenkodogo|Fada N’Gourma|Dedougou|Dori|Gaoua|Ziniare|Kombissiri|Manga|Reo|Yako|Gourcy|Titao|Seguenega|Kongoussi|Zorgho|Garango|Koupela|Pouytenga|Mogtedo|Pabre|Komsilga|Sapone|Koubri|Bousse|Bokin|Tougan|Toma|Djibo|Gorom-Gorom|Markoye|Titabe|Nouna|Boromo|Hounde|Dano|Diebougou|Kampti|Loropeni|Sindou|Orodara|Koloko',
  ],
  [
    'Cameroon',
    'Douala|Yaounde|Garoua|Bafoussam|Bamenda|Maroua|Ngaoundere|Buea|Limbe|Kribi|Kumba|Ebolowa|Bertoua|Nkongsamba|Edea|Foumban|Dschang|Bafang|Mbouda|Bangangte|Bandjoun|Bafut|Kumbo|Ndop|Wum|Fundong|Mamfe|Mundemba|Tiko|Mutengene|Muyuka|Ekona|Loum|Mbanga|Melong|Penja|Njombe|Manjo|Tombel|Nguti|Bakossi|Yabassi|Yingui|Nkondjock|Tonga|Mbang|Ndikinimeki|Makok|Mbankomo|Okola|Soa|Obala|Monatele',
  ],
  [
    'DR Congo',
    'Kinshasa|Lubumbashi|Mbuji-Mayi|Goma|Bukavu|Kisangani|Matadi|Kolwezi|Likasi|Kananga|Tshikapa|Kikwit|Uvira|Bunia|Beni|Butembo|Kindu|Isiro|Bondo|Aketi|Lisala|Bumba|Gbadolite|Gemena|Zongo|Libenge|Mbandaka|Boende|Basankusu|Inongo|Bandundu|Kenge|Mushie|Bolobo|Boma|Muanda|Tshela|Kasangulu|Kimpese|Idiofa|Gungu|Bulungu|Kongolo|Kabalo|Kalemie|Moba|Pweto|Manono|Kamina|Kabinda|Lusambo|Lubao|Mwene-Ditu|Gandajika|Luputa|Tshilenge|Lodja|Lomela|Ikela|Opala|Ubundu|Banalia|Bafwasende|Wamba|Rungu|Poko|Ango|Buta|Mobayi-Mbongo|Yakoma|Bosobolo|Businga|Basoko|Yahuma|Bolomba|Ingende|Bikoro|Lukolela|Kutu|Nioki|Oshwe|Kiri|Masia|Kimbau|Panzi',
  ],
  [
    'Congo',
    'Brazzaville|Pointe-Noire|Dolisie|Nkayi|Owando|Ouesso|Mossendjo|Loubomo|Gamboma|Djambala|Kinkala|Madingou|Sibiti|Impfondo|Sembe|Souanke|Betou|Dongou|Epena|Makoua|Oyo|Boundji|Okoyo|Abala|Bambama|Lekana|Ngo|Mbon|Boko|Mindouli|Bouansa|Mouyondzi|Loutete|Komono|Zanaga|Kibangou|Mayoko|Mbinda',
  ],
  [
    'Morocco',
    'Casablanca|Rabat|Marrakesh|Fes|Tangier|Agadir|Meknes|Oujda|Kenitra|Tetouan|Essaouira|Chefchaouen|Sale|Temara|Mohammedia|Khouribga|Beni Mellal|Nador|Taza|Safi|El Jadida|Errachidia|Ouarzazate|Taroudant|Tiznit|Guelmim|Tan-Tan|Laayoune|Dakhla|Larache|Asilah|Zagora|Midelt|Ifrane|Azrou|Sefrou|Ouezzane|Taounate|Al Hoceima|Driouch|Berkane|Guercif|Taourirt|Sidi Slimane|Sidi Kacem|Khemisset|Tiflet|Ben Slimane|Skhirat|Bouznika|Benslimane|Berrechid|Settat|Sidi Bennour|Youssoufia|Chemaia|Chichaoua|Imintanout|Amizmiz|Asni|Imlil|Tahnaout|Ait Ourir|Demnate|Azilal|Kasba Tadla|Fquih Ben Salah|Oulad Teima|Ait Melloul|Dcheira|Inezgane|Temsia|Biougra|Ait Baha|Tafraout|Tata|Foum Zguid|Zag|Assa|Icht|Massa',
  ],
  [
    'Algeria',
    'Algiers|Oran|Constantine|Annaba|Batna|Tlemcen|Blida|Setif|Bejaia|Tizi Ouzou|Djelfa|Biskra|Tiaret|Tebessa|Ghardaia|Boumerdes|Tipaza|Chlef|Mostaganem|Mascara|Relizane|Saida|Sidi Bel Abbes|Ain Temouchent|Bordj Bou Arreridj|Bouira|M’Sila|Ain Defla|Medea|Khenchela|Souk Ahras|Guelma|Skikda|Jijel|Mila|Oum El Bouaghi|Laghouat|Ouargla|El Oued|Touggourt|Djanet|Illizi|Tamanrasset|In Salah|Adrar|Timimoun|Bechar|Tindouf|Naama|El Bayadh|Ain Sefra|Figuig|Taghit|Beni Abbes|Reggane|Aoulef',
  ],
  [
    'Tunisia',
    'Tunis|Sfax|Sousse|Kairouan|Bizerte|Gabes|Monastir|Djerba|Tozeur|Gafsa|Kasserine|Sidi Bouzid|Nabeul|Hammamet|Kelibia|Korba|Menzel Temime|Zaghouan|Beja|Jendouba|Tabarka|Le Kef|Siliana|Kesra|Maktar|Thala|Sbeitla|Feriana|Metlaoui|Redeyef|Moulares|Nefta|Degache|Douz|Kebili|Zarzis|Ben Gardane|Houmt Souk|Midoun|Matmata|Tataouine|Remada|Dehiba|Mahdia|Chebba|Kerkennah|Msaken|Kalaa Kebira|Kalaa Seghira|Hammam Sousse|Akouda|Port El Kantaoui|Sahline|Moknine|Ksar Hellal|Teboulba|Bekalta|Rejiche|Mellouleche|El Jem|Menzel Bourguiba|Mateur|Ras Jebel|Ghar El Melh|Ben Arous|Ariana|Manouba|Carthage|Sidi Bou Said|La Marsa|Gammarth|Hammam Lif|Rades|Ezzahra|Mornag|Fouchana|Mohamedia|Mnihla',
  ],
  [
    'Egypt',
    'Cairo|Alexandria|Giza|Luxor|Aswan|Port Said|Suez|Mansoura|Tanta|Asyut|Ismailia|Hurghada|Sharm El Sheikh|Damanhur|Zagazig|Faiyum|Minya|Sohag|Qena|Beni Suef|Damietta|Kafr El Sheikh|Marsa Matruh|Arish|Kharga|Siwa|6th of October|Sheikh Zayed|New Cairo|Maadi|Heliopolis|Nasr City|Dokki|Mohandessin|Haram|Agouza|Imbaba|Shubra|Ain Shams|Matariya|Zeitoun|Abbassia|Garden City|Zamalek|Bulaq|Old Cairo|Sayeda Zeinab|Mokattam|Basatin|Helwan|15 May|Shubra El Kheima|Qalyub|Benha|Shibin El Kom|Menouf|Ashmoun|Quesna|Birket El Sab|Mahalla El Kubra|Kafr El Zayat|Zefta|Samannoud|Desouk|Fuwwah|Metoubes|Rosetta|Edko|Abu Hummus|El Amreya|Dekheila|Agami|Sidi Gaber|Smouha|Sidi Bishr|Montaza|Miami|Mandara|Maamoura|Abu Qir|Idku|Ras El Bar|Faraskur|New Damietta|Port Fouad|El Gouna|Safaga|Quseir|Marsa Alam|Ain Sokhna|Ras Gharib|Fayed|Abu Suwir|Qantara|Kassassin|Faqous|Husseiniya|Abu Hammad|Abu Kebir|Diarb Negm|Hihya|Mashtool El Souk|Awlad Saqr|Bilbeis|El Qanayat|El Salheya|Kafr Saqr|San El Hagar|Dikirnis|Sherbin|Bilqas|Nabaruh|Talkha|Mit Ghamr|Aga|Sinbillawain|Manzala|El Matareya|Gamasa|Biyala|El Hamool|Fouh|Qallin',
  ],
  [
    'Zimbabwe',
    'Harare|Bulawayo|Chitungwiza|Mutare|Gweru|Kwekwe|Masvingo|Victoria Falls|Kadoma|Norton|Chegutu|Marondera|Bindura|Beitbridge|Zvishavane|Hwange|Redcliff|Kariba|Chinhoyi|Karoi|Shamva|Murehwa|Rusape|Nyanga|Chipinge|Chiredzi|Triangle|Gwanda|Plumtree|Lupane|Binga|Tsholotsho|Kezi|Filabusi|Esigodini|Mazowe|Glendale|Concession|Mvurwi|Guruve|Centenary|Mount Darwin|Rusinga|Mudzi|Mutoko|Makoni|Headlands|Nyazura|Buhera|Gutu|Bikita|Zaka|Mwenezi|Rutenga|Mberengwa|Mashava|Shurugwi|Chivi|Chivhu|Mvuma|Lalapanzi|Chakari|Sanyati|Gokwe|Nembudziya|Magunje|Kamativi|Dete',
  ],
  [
    'Zambia',
    'Lusaka|Kitwe|Ndola|Kabwe|Chingola|Mufulira|Livingstone|Luanshya|Chipata|Kasama|Solwezi|Mongu|Mansa|Choma|Mazabuka|Kafue|Kalulushi|Chililabombwe|Kapiri Mposhi|Monze|Mpika|Chambishi|Chilanga|Kansanshi|Mwinilunga|Kasempa|Mufumbwe|Kabompo|Zambezi|Chavuma|Kalumbila|Lumwana|Manyinga|Ikelenge|Lufwanyama|Masaiti|Mkushi|Serenje|Chisamba|Chibombo|Mumbwa|Itezhi-Tezhi|Namwala|Sinazongwe|Gwembe|Siavonga|Chirundu|Kazungula|Sesheke|Mwandi|Kalomo|Zimba|Chongwe|Rufunsa|Luangwa|Nyimba|Petauke|Sinda|Katete|Chadiza|Mfuwe|Lundazi|Mambwe|Mungwi|Mbala|Nakonde|Isoka|Chinsali|Kaputa|Nchelenge|Kawambwa|Mwense|Mporokoso|Luwingu|Chama|Shiwangandu',
  ],
  [
    'Mozambique',
    'Maputo|Matola|Beira|Nampula|Chimoio|Nacala|Quelimane|Tete|Pemba|Xai-Xai|Lichinga|Inhambane|Maxixe|Gurue|Angoche|Dondo|Mocuba|Cuamba|Montepuez|Mueda|Ilha de Mocambique|Mossuril|Monapo|Meconta|Murrupula|Ribaue|Malema|Lalaua|Muecate|Nacaroa|Erati|Memba|Larde|Moma|Mogincual|Pebane|Mocubela|Gile|Alto Molocue|Namarroi|Lugela|Namacurra|Nicoadala|Inhassunge|Chinde|Luabo|Marromeu|Maringue|Gorongosa|Nhamatanda|Buzi|Machanga|Govuro|Inhassoro|Vilankulo|Massinga|Morrumbene|Homoine|Jangamo|Zavala|Inharrime|Panda|Funhalouro|Mabote|Mapinhane|Muabsa|Pomene|Zandamela|Guija|Chokwe|Chibuto|Manjacaze|Chongoene|Bilene|Macia|Manhica|Marracuene|Boane|Namaacha|Bela Vista|Magude|Moamba|Ressano Garcia',
  ],
  [
    'Angola',
    'Luanda|Huambo|Lobito|Benguela|Lubango|Cabinda|Malanje|Namibe|Soyo|Uige|Ndalatando|Sumbe|Menongue|Ondjiva|Dundo|Saurimo|Lucapa|Caxito|Mbanza-Kongo|Mbanza Kongo|Buco Zau|Belize|Cacongo|Necuto|Miconje|Dinge|Bembe|Noqui|Lufico|Negage|Sanza Pombo|Ambuila|Songo|Mucaba|Bungo|Quimbele|Damba|Milunga|Puri|Lucunga|Kangola|Quibaxe|Lucala|Cambambe|Cacuso|Calulo|Libolo|Quirima|Massango|Marimba|Calandula|Cangandala|Kalandula|Lombe|Pungo Andongo|Quela|Xa-Muteba|Capenda-Camulemba|Cuango|Luremo|Lubalo|Cuilo|Caungula|Lovua|Camaxilo|Kuilo|Catumbela|Baia Farta|Dombe Grande|Cubal|Ganda|Caimbambo|Chongoroi|Bocoio|Balombo|Luacano|Luau|Cameia|Leua|Camanongue|Alto Zambeze|Cazombo|Calunda|Macondo|Lumbala Nguimbo|Nana Candundo|Luena|Lucusse|Chiume|Cangumbe|Lutuai|Cuito Cuanavale|Longa|Chitembo|Cuchi|N Riquinha|Savate|Mavinga|Rivungo|Dirico|Calai|Cuangar|Namacunde|Cahama|Curoca|Oncocua|Xangongo|Humbe|Mongua|Cuvelai|Mupa|Chitado|Ruacana|Tombua|Virei|Bibala|Camucuio|Humpata|Chibia|Gambos|Quilengues|Cacula|Caluquembe|Jamba|Chipindo|Kuvango|Hulia|Matala|Kakonda|Dongo|Cassinga|Tchamutete',
  ],
  [
    'Botswana',
    'Gaborone|Francistown|Maun|Molepolole|Serowe|Mahalapye|Kasane|Palapye|Mochudi|Kanye|Mogoditshane|Thamaga|Bobonong|Selebi-Phikwe|Tonota|Letlhakane|Orapa|Jwaneng|Lobatse|Ramotswa|Mmopane|Metsimotlhabe|Gabane|Tlokweng|Mmadinare|Sefophe|Nata|Gweta|Rakops|Masunga|Tshesebe|Matsiloje|Maitengwe|Tutume|Mosetse|Dukwi|Sebina|Kavimba|Sua|Mabesekwa|Oliphants Drift|Sikwane|Pilane|Kumakwane|Moshupa|Lentsweletau|Lephepe|Botlhapatlou|Mmankgodi|Otse|Mokatako|Goodhope|Pitsane|Mmathethe|Bray|Werda|Kang|Hukuntsi|Lehututu|Tshane|Manyana|Ncojane|Kalkfontein|Mabutsane|Sekoma|Khakhea|Mokgomane',
  ],
  [
    'Namibia',
    'Windhoek|Walvis Bay|Swakopmund|Oshakati|Rundu|Katima Mulilo|Otjiwarongo|Luderitz|Okahandja|Gobabis|Rehoboth|Grootfontein|Tsumeb|Ondangwa|Ongwediva|Outapi|Eenhana|Nkurenkuru|Khorixas|Omaruru|Karibib|Usakos|Arandis|Henties Bay|Kamanjab|Opuwo|Mariental|Keetmanshoop|Bethanie|Aus|Rosh Pinah|Oranjemund|Karasburg|Warmbad|Noordoewer|Gibeon|Aroab|Koes|Tses|Berseba|Maltahohe|Helmeringhausen|Gochas|Stampriet|Aranos|Leonardville|Epukiro|Otjinene|Witvlei|Seeis|Dordabis|Hochfeld|Okandjatu|Otjituuo|Coblenz|Kalkfeld|Otjimbingwe|Wilhelmstal|Otjohorongo|Spitzkoppe|Uis|Twyfelfontein|Palmwag|Sesfontein|Etosha|Okaukuejo|Namutoni|Halali|Oshivelo|Omuthiya|Oshikango|Helao Nafidi|Engela|Okongo|Ondobe|Oshikuku|Ogongo|Olukonda|Oniipa|Onyaanya|Okankolo|Elim|Tsandi|Okahao|Opowo',
  ],
  [
    'Malawi',
    'Lilongwe|Blantyre|Mzuzu|Zomba|Kasungu|Mangochi|Karonga|Salima|Nkhotakota|Liwonde|Balaka|Mchinji|Dedza|Ntcheu|Ntchisi|Dowa|Mponela|Mzimba|Rumphi|Nkhata Bay|Chitipa|Likoma|Mulanje|Thyolo|Chiradzulu|Phalombe|Mwanza|Neno|Machinga|Limbe|Lunzu|Bangwe|Chikwawa|Nsanje|Senga Bay|Monkey Bay|Katumbi|Chisenga|Nthalire|Chikwina|Usisya',
  ],
  [
    'Somalia',
    'Mogadishu|Hargeisa|Bosaso|Kismayo|Baidoa|Garowe|Burao|Beledweyne|Galkayo|Berbera|Marka|Jowhar|Afgooye|Merca|Bardhere|Jamame|Afmadow|Dhoobley|Luuq|Garbahaarey|Doolow|Buala|Jilib|Badhaadhe|Ras Kamboni|Baraawe|Qoryoley|Kurtunwaarey|Sablaale|Wanlaweyn|Audheegle|Balcad|Mahaday|Adale|Cadale|Warsheikh|Mareeg|Bulo Burte|Jalalaqsi|Mahas|Halgan|Ferfer|Mustahil|Kelafo|Godey|Dhuusamareeb|Guriel|Ceel Buur|Herale|Abudwaq|Baxdo|Cadaado|Hobyo|Xarardheere|Wisil|Jirriiban|Bursalah|Goldogob|Burtinle|Qardho|Rako|Iskushuban|Bandarbeyla|Hafun|Hurdiya|Carmo|Alula|Caluula|Candala|Bargal|Haylan|Laasqoray|Ceerigaabo|Badhan|Dhahar|Oodweyne|Sheikh|Bulhar|Lughaye|Borama|Dilla|Gabiley|Wajaale|Saylac',
  ],
  [
    'Sudan',
    'Khartoum|Omdurman|Khartoum North|Port Sudan|Kassala|El Obeid|Nyala|Wad Madani|El Fasher|Gedaref|Atbara|Shendi|Damazin|Kosti|Rabak|Sennar|Singa|Dilling|Kadugli|Ed Dueim|El Manaqil|Rufaa|Al Hasaheisa|Al Kamlin|Al Geteina|Wad Rawah|Bashaier|Um Ruwaba|Er Rahad|Sodari|Bara|Umm Kaddadah|Mellit|Kutum|Kabkabiya|Tawila|Saraf Umra|Kas|Zalingei|Garsila|Bindisi|Mukjar|Nertiti|Rokero|Golo|Abu Zabad|Babanusa|Muglad|Abyei|Meiram|Keilak|Talodi|Kologi|Tungaru|Kauda|Buram|Rehed al Birdi|Abu Jibeha|El Buram|Gereida|Tullus|Dimsu|Shattaya|Mershing|Menawashi|Katila|Marra|Ed Daein|Adila|Assalaya|Shearia|Yassin|Dakhli|Wadi Salih|Bendasi|Ed al Fursan|Tima',
  ],
  [
    'South Sudan',
    'Juba|Wau|Malakal|Yei|Aweil|Bentiu|Torit|Bor|Rumbek|Yambio|Maridi|Kapoeta|Tonj|Yirol|Pibor|Akobo|Nasir|Kodok|Renk|Melut|Paloich|Bunj|Koch|Leer|Mayom|Mankien|Pariang|Guit|Rubkona|Awerial|Cueibet|Agar|Aluakluak|Akot|Wulu|Kangi|Thiet|Kuajok|Gogrial|Warrap|Turu|Bagari|Bussere|Bazia|Momoi|Faraksika|Mbili|Tambura|Nagero|Nzara|Ibba|Mundri|Mvolo|Morobo|Lainya|Kajo Keji|Magwi|Ikotos|Budi|Chukudum|Narus|Lafon|Pochalla|Nyirol|Uror|Ayod|Duk|Twic|Agok|Manyo|Fashoda|Maban|Baliet|Longochuk|Maiwut|Luakpiny|Panyikang|Jur River',
  ],
  [
    'Libya',
    'Tripoli|Benghazi|Misrata|Sabha|Zawiya|Tobruk|Al Bayda|Ajdabiya|Zliten|Derna|Sabratha|Sirte|Ghadames|Ghat|Ubari|Murzuk|Zawilah|Hun|Waddan|Sawfajjin|Brak|Zintan|Rujban|Yafran|Kikla|Gharyan|Tarhuna|Msallata|Al Khums|Lebda|Tawergha|Bani Walid|Abu Grain|Badr|Nalut|Daraj|Sinawin|Jadu|Al Jamil|Al Maya|Az Zawiyah|Surman|Al Ajaylat|Zuwara|Riqdalin|Janzur|Saiyad|Al Aziziyah|Al Marj|Shahat|Al Qubbah|Umm al Rizam|Bardia|Musaid|Kambut|Jaghbub|Brega|Ras Lanuf|Bin Jawad|Sidra|Al Nawfaliyah|Harawa|Buerat|Sokna|Fugaha|Zallah|Mizda|Qasr al Hajj|Tmassah|Tmessa|Qatrun|Madrusa|Zighan|Ghadwa|Germa|Bint Bayya|Samnu|Tamanhint|Seba|Abu Grein',
  ],
  [
    'Sierra Leone',
    'Freetown|Bo|Kenema|Makeni|Koidu|Port Loko|Lunsar|Waterloo|Kabala|Magburaka|Moyamba|Kailahun|Bonthe|Pujehun|Mattru Jong|Zimmi|Sulima|Gbangbatok|Mogbwemo|Shenge|York|Kent|Tombo|Hastings|Jui|Wellington|Calaba Town|Goderich|Lumley|Aberdeen|Kroo Bay|Congo Town|Murray Town|Kingtom|Brookfields|New England|Kissy|Cline Town|Fourah Bay|Regent|Gloucester|Leicester|Charlotte|Bathurst|Sussex|Mambo|Sattia|Songo|Russell|Tasso|Bolima|Bendu|Nitti|Kpaki',
  ],
  [
    'Liberia',
    'Monrovia|Gbarnga|Buchanan|Ganta|Kakata|Harper|Voinjama|Zwedru|Robertsport|Bopolu|Bensonville|Harbel|Klay|Tubmanburg|Belle Yella|Kongba|Bokomu|Gbarma|Careysburg|Marshall|Caldwell|Gardnersville|Paynesville|Sinkor|Congo Town|Old Road|New Kru Town|West Point|Capitol Hill|Mamba Point|Lakpase|Red Light|Goba Town|Barnersville|New Georgia|Soniwein|Logan Town|Dixville|New Matadi|Vai Town|ELWA|Duport|Fiamah|Joe Blow|Kendeja|Edina|Hartford|Wayzohn|Zondo|Suakoko|Phebe|Palala|Sanoyea|Kokoyah|Zota|Boinsen|Kpaii|Salala|Gbatala|Totota|Bong Mines|Saclepea|Tappita|Karnplay|Zekepa|Bahn|Tchien|Fish Town|Barclayville|Pleebo|Webbo|Karloke|Karnweaken|Foya|Kolahun|Vahun|Lofa Bridge|Bomi',
  ],
  [
    'Togo',
    'Lome|Sokode|Kara|Kpalime|Atakpame|Aneho|Dapaong|Mango|Niamtougou|Bafilo|Bassar|Tchamba|Sotouboua|Blitta|Badou|Amlame|Keve|Tsevie|Notse|Tabligbo|Vogan|Keta|Dzodze|Kande|Guerin-Kouka|Pagouda|Kabou|Bangeli|Elavagnon|Kpalime|Agome-Yoh|Tohoun|Aplahoue|Dogbo|Lalo|Atheme|Tokpli|Baguida|Kpeme|Gbodje|Kovie|Mission-Tove|Adetikope|Sanguera|Davie|Cacaveli|Agoe|Tokoin|Kodjoviakope|Amoutieve|Hanoukope|Bena|Hedzranawoe|Adidogome|Kelegougan|Agoe-Nyive',
  ],
  [
    'Benin',
    'Cotonou|Porto-Novo|Parakou|Abomey-Calavi|Djougou|Bohicon|Natitingou|Kandi|Ouidah|Lokossa|Abomey|Malanville|Savalou|Nikki|Dogbo-Tota|Pobe|Sakete|Allada|Come|Grand-Popo|Aplahoue|Djakotomey|Klouekanme|Lalo|Toviklin|Atheme|Bopa|Houeyogbe|Kpomasse|Tori-Bossito|So-Ava|Agbangnizoun|Cana|Djidja|Za-Kpota|Zogbodomey|Cove|Zagnanado|Ouinhi|Ketou|Adja-Ouere|Ifangni|Bonou|Dangbo|Avrankou|Akpro-Missérété|Adjohoun|Seme-Kpodji|Aguégués|Dassa-Zoumè|Glazoue|Save|Ouesse|Tchaourou|Bante|Bassila|Copargo|Ouake|N Dali|Kalale|Bembereke|Sinende|Banikoara|Gogounou|Segbana|Karimama|Toukountouna|Boukoumbe|Materi|Cobly|Tanguieta|Kouande|Kerou|Pehunko|Tobre',
  ],
  [
    'Gambia',
    'Banjul|Serekunda|Brikama|Bakau|Lamin|Farafenni|Sukuta|Brufut|Tanji|Gunjur|Kartong|Abuko|Nema Kunku|Wellingara|Banjulinding|Yundum|Busumbala|Farato|Jambanjelly|Tujereng|Sanyang|Kafuta|Bintang|Bwiam|Kanilai|Basori|Sibanor|Bondali|Kalagi|Brefet|Somita|Ndemban|Old Jeshwang|Kanifing|Bakoteh|Latri Kunda|Tallinding|Diabugu|Bansang|Janjanbureh|Georgetown|Kuntaur|Ngayen Sanjal|Kaur|Brikama Ba|Sami|Kass Wolof|Mansakonko|Soma|Pakalinding|Jiffarong|Jurunku|Bureng|Dobong|Kaiaf|Genieri|Toniataba|Sankwia|Wassu|Kudang|Tabanani',
  ],
  [
    'Guinea',
    'Conakry|Nzerekore|Kankan|Kindia|Labe|Mamou|Boke|Siguiri|Kissidougou|Gueckedou|Macenta|Faranah|Dabola|Kouroussa|Kerouane|Mandiana|Beyla|Pita|Lelouma|Tougue|Koubia|Gaoual|Koundara|Fria|Boffa|Dubreka|Forecariah|Coyah|Norassoba|Kintinian|Doko|Dinguiraye|Kalinko|Selouma|Marela|Balato|Tintioule|Dogomet|Konindou|Koba|Tondon|Kolente|Madina-Oula|Oure-Kaba|Bambaya',
  ],
  [
    'Guinea-Bissau',
    'Bissau|Bafata|Gabu|Bissora|Bolama|Cacheu|Catio|Buba|Farim|Quinhamel|Mansoa|Canchungo|Bula|Mansaba|Nhacra|Safim|Cumura|Prabis|Biombo|Bambadinca|Xime|Enxude|Galomaro|Geba|Contuboel|Sonaco|Campeane|Pitche|Nova Lamego|Madina do Boe|Bajocunda|Dulombi|Pirada|Canquelifa|Paunca|Sare Bocar|Sambu|Boe|Cheche|Piche|Buruntuma|Cosse|Xitole|Sao Domingos|Ingore|Jolmete|Biambe|Suzana|Varela|Calequisse|Caio|Cacine|Bedanda|Tombali|Empada|Fulacunda|Quebo|Madina de Baixo|Mampata|Nhala|Sare Bacar|Uelingara',
  ],
  [
    'Niger',
    'Niamey|Zinder|Maradi|Agadez|Tahoua|Dosso|Diffa|Arlit|Birni-Nkonni|Tessaoua|Gaya|Dogondoutchi|Tillaberi|Tchirozerine|Dakoro|Magaria|Matameye|Mirriah|Goure|Maine-Soroa|Nguigmi|Bilma|Dirkou|Ingal|Azelik|Iferouane|Timia|Tanout|Takeita|Gangara|Belbedji|Kantche|Mayahi|Aguie|Guidan Roumdji|Madarounfa|Gazaoua|Djirataoua|Chadakori|Safar|Soultan|Attantane|Dan Issa|Kourfeye|Kourtèye|Loga|Foulmari|Harikanassou|Koure|Say|Kirtachi|Torodi|Makalondi|Tamou|Gotheye|Ouallam|Simiri|Tondikiwindi|Dingazi|Banibangou|Abala|Sanam|Ayorou|Filingue|Tera|Gorouol|Dargol|Kokorou|Dantiandou|Balleyara|Tagazar|Fandou|Koygolo|Boboye|Tibiri|Cissia',
  ],
  [
    'Chad',
    'N’Djamena|Moundou|Sarh|Abeche|Kelo|Koumra|Pala|Am Timan|Bongor|Mongo|Doba|Ati|Faya-Largeau|Fada|Bitkine|Massenya|Biltine|Iriba|Gueréda|Amdjarass|Oum Hadjer|Goz Beida|Adre|Abou Deia|Melfi|Mangalme|Djedaa|Koundjourou|Haraze Mangueigne|Haraze|Goundi|Moissala|Bedjondo|Benoy|Gore|Bebedjia|Bessao|Lai|Lere|Binder|Bouroum|Gounou Gaya|Fianga|Guere|Bousso|Miltou|Ba-Illi|Bardai|Zouar|Aouzou|Wour|Yebbi Bou|Yebbi Souma|Bardaï|Ounianga Kebir|Faya|Largeau|Kouba Olanga|Oum Chalouba|Arada|Mata|Djourab|Salal|Koro Toro',
  ],
  [
    'Gabon',
    'Libreville|Port-Gentil|Franceville|Oyem|Moanda|Lambarene|Mouila|Tchibanga|Makokou|Koulamoutou|Bitam|Lastoursville|Ndende|Fougamou|Ndjole|Booue|Akiem|Okondja|Mekambo|Omboue|Gamba|Sette Cama|Mayumba|Moabi|Yombi|Bakoumba|Mounana|Lekoni|Ngouoni|Bongoville|Leconi|Boumango|Pana|Iboundji|Mimongo|Mbigou|Pouale|Malinga|Lebamba|Mandji|Ovan|Mitzic|Minvoul|Medouneu|Lalara|Assok|Meyo Biboulou|Bissok|Nkok|Akanda|Owendo|Ntoum|Kougouleu|Cocobeach|Donguila|Nzamaligue|Alombie|Assango|Chinchoua',
  ],
  [
    'Equatorial Guinea',
    'Malabo|Bata|Oyala|Ebebiyin|Aconibe|Luba|Riaba|Mengomeyen|Nsork|Anisoc|Cogo|Mbini|Acalayong|Corisco|Niefang|Micomeseng|Bicurga|Ncue|Bidjabidjan|Abayak|Ayamiken|Evu|Asok|Nsang|Mongomo|Akurenam|Nkimi|Oveng|Nkolobeng|Abam|Alum|Aseng|Basak|Mfaman|Ndumensoc|Nkin|Acoc|Machinda|Ncolombong|Bolondo|Sampaca|Utonde|Ngombe|Asui|Abia|Ekuku|Bicogo|Dibolo',
  ],
  [
    'Central African Republic',
    'Bangui|Bimbo|Berberati|Carnot|Bambari|Bouar|Bossangoa|Bria|Bangassou|Nola|Kaga-Bandoro|Mbaiki|Boda|Bozoum|Paoua|Batangafo|Kabo|Kouango|Sibut|Damara|Bogangolo|Bossembele|Yaloke|Baoro|Baboua|Abba|Bocaranga|Ngaoundaye|Bemal|Bogila|Niem|Bouca|Mbres|Dekoa|Bamingui|Ndele|Ouadda|Ouanda Djalle|Yalinga|Bakouma|Rafai|Gambo|Ouango|Mobaye|Alindao|Kongbo|Kembe|Dimbi|Mingala|Zemio|Obo|Bambouti|Djema|Nzacko|Mongoumba|Bongande|Gbango|Bambio|Salo|Bayanga',
  ],
  [
    'Madagascar',
    'Antananarivo|Toamasina|Antsirabe|Fianarantsoa|Mahajanga|Toliara|Antsiranana|Ambovombe|Morondava|Ambatondrazaka|Manakara|Tsiroanomandidy|Sambava|Mananjary|Farafangana|Moramanga|Antsohihy|Maintirano|Ambositra|Ihosy|Betroka|Ampanihy|Tolanaro|Nosy Be|Hell-Ville|Andoany|Ambalavao|Ranomafana|Arivonimamo|Miarinarivo|Soavinandriana|Ambatolampy|Antanifotsy|Andasibe|Brickaville|Foulpointe|Fenoarivo Atsinanana|Mahavelona|Vatomandry|Mahanoro|Nosy Varika|Vangaindrano|Tolagnaro|Amboasary|Tsiombe|Beloha|Betioky|Morombe|Belo Tsiribihina|Miandrivazo|Antsalova|Besalampy|Soalala|Marovoay|Ambato Boeny|Maevatanana|Port-Berge|Boriziny|Analalava|Bealanana|Befandriana|Mandritsara|Maroantsetra|Mananara|Soanierana Ivongo|Sainte-Marie|Ambodifotatra|Andapa|Vohemar|Iharana|Ambilobe|Ambanja',
  ],
  [
    'Mauritius',
    'Port Louis|Beau Bassin|Curepipe|Vacoas|Quatre Bornes|Mahebourg|Flic en Flac|Grand Baie|Triolet|Goodlands|Centre de Flacq|Bel Air|Souillac|Chemin Grenier|Rose Belle|New Grove|Plaine Magnien|Rivière des Anguilles|Saint Pierre|Moka|Quartier Militaire|Montagne Blanche|Camp de Masque|Poste de Flacq|Roches Noires|Poudre d’Or|Grand Gaube|Cap Malheureux|Pereybere|Trou aux Biches|Mont Choisy|Pointe aux Piments|Balaclava|Pailles|Reduit|Ebene|Rose Hill|Phoenix|Highlands|Floreal|Bambous|Petite Rivière|Albion|Cascavelle|Tamarin|Grande Rivière Noire|Chamarel|Le Morne|Case Noyale|La Gaulette|Bel Ombre|Baie du Cap|Surinam|Bois Cheri|La Flora|Savanne|Grand Bois|Vieux Grand Port|Ferney|Nouvelle France|Cluny|Union Park|Montagne Longue|Notre Dame|Pamplemousses|Plaine des Papayes|Morcellement Saint Andre|Fond du Sac|The Vale',
  ],
  [
    'Seychelles',
    'Victoria|Beau Vallon|Anse Royale|Anse Boileau|Port Glaud|Grand Anse|La Digue|Baie Sainte Anne|Praslin|Grand Anse Praslin|Amitie|Cap Samy|Saint Louis|Cascade|Anse aux Pins|Pointe Larue|Roche Caiman|Les Mamelles|Bel Air|Mont Fleuri|Glacis|North East Point|Anse Etoile|Vista Do Mar|De Quincey Village|Takamaka|Baie Lazare|Machabee|Anse Nord Est|La Passe|Anse Reunion|Anse Gaulette|Anse Patates|Anse Source d’Argent|Cliff|Anse Grosse Roche|Anse Marron|Anse Kerlan|Anse Georgette|Anse Lazio|Chez Batista|Rosie|Eden Island|Brilliant|Perseverance|Chauve Souris|Consolation|Anse Des Genets|Beoliere|Port Launay|Misere|Anse La Mouche|Anse Louis|Anse A La Mouche',
  ],
  [
    'Cape Verde',
    'Praia|Mindelo|Santa Maria|Espargos|Assomada|Pedra Badejo|Tarrafal|Porto Novo|Ribeira Grande|Ponta do Sol|Pombas|Sao Vicente|Sal Rei|Vila do Maio|Porto Ingles|Cidade Velha|Palmeira|Pedra de Lume|Murdeira|Miramar|Salamansa|Calhau|Floresta|Madeiral|Sao Pedro|Sao Jorge|Torto|Pilao Cao|Janela|Ribeira das Pombas|Cruzinha|Cha de Igreja|Tarrafal de Monte Trigo|Ribeira da Cruz|Monte Trigo|Mosteiros|Fajazinha|Faja Grande|Lajedos|Sinagoga|Coculi|Chao de Tanque|Manta Velha|Pico da Cruz|Paul|Curral das Vacas|Vila das Pombas|Lazareto|Aguada|Lameirao|Matoti|Terra Branca|Prainha|Ponta da Areia|Baia das Gatas|Praia da Chave|ZEPA|Sarugal|Rabil|Bofarreira|Estancia de Baixo|Fundo das Figueiras|Povoacao Velha|Curral Velho|Derrubado|Morro de Sal|Ponta Preta|Igrejinha|Mata de Trapa|Covoada|Ponta do Sino|Monte Leao|Cha de Matias|Pedras de Lavandeira|Ribeira de Mundo|Baia da Parda|Pedro Vaz|Bellavista|Figueira da Horta|Calhetinha|Ribeira Dom Joao|Sao Domingos|Trindade|Ribeirao Chiqueiro|Sao Filipe|Joao Teves|Sao Jorge dos Orgaos|Santa Catarina|Achada Falcao|Boa Entrada|Ribeira da Barca|Porto Madeira|Calheta de Sao Miguel|Picos|Achada Monte|Chao Bom|Vila do Tarrafal|Porto Formoso|Banana|Ponta de Sao Bras|Flamengos|Fonte de Barca|Ribeira de Sao Joao|Praia Formosa|Sao Martinho Grande|Cancelo|Achada Fazenda|Ribeira da Prata|Porto de Santa Cruz|Fonte do Santiago|Ribeira Grande de Santiago|Santana|Sao Salvador do Mundo|Nova Sintra|Furna|Cova Rodela|Campo Baixo|Pedra|Vila Nova Sintra',
  ],
  [
    'Sao Tome and Principe',
    'Sao Tome|Santo Antonio|Neves|Santana|Trindade|Guadalupe|Bombom|Madalena|Ribeira Afonso|Angolares|Porto Alegre|Pague|Monte Cafe|Milagrosa|Caixao Grande|Agostinho Neto|Petit Paris|Praia|Conceicao|Santa Cruz|Almas|Batepa|Blublu|Macambrara|Nova Moca|Uba Budo|Bombaim|Fazenda|Agua Porca|Cantagalo|Rosema|Grupo|Principe|Portinho|Abade|Sundy|Infante Dom Henrique|Belo Monte|Sao Joaquim|Maria Correia|Cruz|Ribeira Ize',
  ],
  [
    'Comoros',
    'Moroni|Mutsamudu|Fomboni|Domoni|Tsembehou|Mbeni|Ouani|Sima|Moya|Nkourani|Koimbani|Hahaya|Bahani|Bambao|Ongoujou|Dzahadjou|Ouzioini|Tsinimoipanga|Ngazidja|Hamahamet|Naou|Ouenfou|Wanani|Mavingouni|Itsikoudi|Chandra|Patsy|Tsinimoichongo|Ivembeni|Djomani|Bandamadji|Kourani|Mahora|Boungoueni|Moheli|Hoani|Nioumachoua|Miringoni|Kangani|Djando|Wambani|Hamavouna|Msiri|Chikoni|Ndrondroni|Mbatsé|Pimba|Nyambadao|Mirontsi|Bazimini|Koki|Limbi|Tremoni|Jandza|Mji Mwema|Ngani|Lagune|Chironkamba|Pomoni|Mnadzicotso|Sanfi|Bandrani',
  ],
  [
    'Djibouti',
    'Djibouti City|Ali Sabieh|Tadjourah|Obock|Dikhil|Arta|Holhol|Dorra|Balho|Yoboki|Galafi|As Eyla|Mouloud|Ali Adde|Assamo|Guisti|Guelile|Sankal|Douda|Loyada|Khor Angar|Moulhoule|Fagal|Medeho|Alaili Dadda|Randa|Airolaf|Sibiti|Day|Assa Gaila|Bonhoure|Godoria',
  ],
  [
    'Eritrea',
    'Asmara|Keren|Massawa|Assab|Mendefera|Barentu|Adi Keyh|Dekemhare|Adi Quala|Senafe|Teseney|Akurdet|Ghinda|Nefasit|Segeneiti|Digsa|Areza|Mai Mine|Adi Tekelezan|Hagaz|Serejeka|Dembe Saim|Galadima|Goluj|Elabered|Kudo Feredu|Fana|Adi Selam|Anseba|Halhal|Habero|Kerkebet|Asmat|Nakfa|Afabet|Karora|Kubkub|Shuk|Tub|Badme|Unda|Barakin|Adi Mehameday|Awgaro|Adi Hakin|Omhajer|Guluj|Bisha|Ali Ghider|Aligider|Gherghera|Adi Kwala|Adi Baro|Antore|Adi Abu',
  ],
  [
    'Eswatini',
    'Mbabane|Manzini|Lobamba|Siteki|Nhlangano|Hlatikulu|Mankayane|Matsapha|Kwaluseni|Ezulwini|Piggs Peak|Bulembu|Mhlambanyatsi|Bhunya|Siphofaneni|Big Bend|Simunye|Mhlume|Tshaneni|Vuvulane|Lavumisa|Nsoko|Matsanjeni|Hluthi|Gege|Sigwe|Kubuta|Sithobela|Somntongo|Sitobela|Maphungwane|Mhlosheni|Ngudzeni|Zombodze|Nkambeni|Sicunusa|KaMhlushwa|Mliba|Crooks|Nyonyane|Mantenga|Malkerns|Luyengo|Sidvokodvo|Mpaka|Lomahasha|Shewula|Mambane|Mayiwane',
  ],
  [
    'Lesotho',
    'Maseru|Teyateyaneng|Mafeteng|Hlotse|Mohale’s Hoek|Maputsoe|Quthing|Qacha’s Nek|Butha-Buthe|Mokhotlong|Thaba-Tseka|Roma|Morija|Mazenod|Semonkong|Peka|Lejone|Kao|Bokong|Sani|Tlokoeng|Katse|Mohale Dam|Matsieng|Likhoele|Monyake|Motsekuoa|Qaba|Thaba Bosiu|Machache|Nyakosoba|Boqate|Nazareth|Ha Ntsi|Setibing|Tebang|Sefikeng|Mount Moorosi|Mphaki|Alwyns Kop|Qomoqomong|Tosing|Seqhobong|Telu|Sekake|White Hill|Mpiti|Ha Sekake|Sehlabathebe|Tsoelike|Mokopela|Mpharane|Bolepeletsa|Ramatseliso|Nkau|Kuebunyane|Sani Top|Leribe|Pitseng|Kolo|Fobane|Tajane|Ha Seshote|Molefe|Khanyane|Mamathe|Mapoteng|Mokomahatsi|Berea|Ribaneng|Tsa Kholo',
  ],
  [
    'Mauritania',
    'Nouakchott|Nouadhibou|Kiffa|Rosso|Kaedi|Zouerat|Atar|Nema|Aleg|Aioun|Boghe|Selibaby|Tidjikja|Oualata|Chinguetti|Ouadane|Tichitt|Moughataa|Akjoujt|Tamchekett|Tintane|Kobenni|Ain Farba|Timbedra|Djiguenni|Amourj|Bassiknou|Chegar|Fassala|Nbeika|Adel Bagrou|Bou Ghadoum|Boughadoum|Toungad|Bababe|Kamour|Maghama|Monguel|Mbagne|Rkiz|Mederdra|Ouad Naga|Boutilimit|Jreida|Keur-Macene|Tiguent|Tekane|Dagana|Podor|Ndioum|Aere Mbar|Thilogne|Semme|Waounde|Kanel|Bakel|Deava|Gouraye|Khabou|Ould Yenje|Wompou|Toulel|Tingha|Bode|Djowol|Bagodine',
  ],
]

const CITY_ALIASES: Readonly<Record<string, string>> = {
  joburg: 'Johannesburg',
  jozi: 'Johannesburg',
  ph: 'Port Harcourt',
  portharcourt: 'Port Harcourt',
  abj: 'Abuja',
  eko: 'Lagos',
  gidi: 'Lagos',
  addis: 'Addis Ababa',
  'st louis': 'Saint-Louis',
  cpt: 'Cape Town',
  durbs: 'Durban',
}

const CITY_TO_COUNTRY = new Map<string, { city: string; country: string }>()
const CITY_ALIAS_TARGETS = new Map<string, string>()
const COUNTRY_LOOKUP = new Map<string, string>()

for (const [country, aliases] of Object.entries(COUNTRIES)) {
  COUNTRY_LOOKUP.set(normalizePhrase(country), country)
  for (const alias of aliases) {
    const key = normalizePhrase(alias)
    if (key) COUNTRY_LOOKUP.set(key, country)
  }
}

for (const [country, list] of CITY_GROUPS) {
  for (const rawCity of list.split('|')) {
    const city = rawCity.trim()
    if (!city) continue
    const key = normalizePhrase(city)
    if (key && !CITY_TO_COUNTRY.has(key)) {
      CITY_TO_COUNTRY.set(key, { city, country })
    }
  }
}

for (const [alias, target] of Object.entries(CITY_ALIASES)) {
  const aliasKey = normalizePhrase(alias)
  const targetKey = normalizePhrase(target)
  if (!aliasKey) continue
  CITY_ALIAS_TARGETS.set(aliasKey, targetKey)
  if (!CITY_TO_COUNTRY.has(targetKey)) {
    const country = COUNTRY_LOOKUP.get(normalizePhrase(target))
    if (country) CITY_TO_COUNTRY.set(targetKey, { city: target, country })
  }
}

function countryAliasesFor(country: string): readonly string[] {
  return COUNTRIES[country] ?? []
}

function cityAliasesFor(city: string): readonly string[] {
  const targetKey = normalizePhrase(city)
  const aliases: string[] = []
  for (const [aliasKey, cityKey] of CITY_ALIAS_TARGETS) {
    if (aliasKey !== cityKey && cityKey === targetKey) aliases.push(aliasKey)
  }
  return aliases
}

export function describePlace(place: string): PlaceInfo {
  const empty: PlaceInfo = {
    city: null,
    cityKey: null,
    cityAliases: [],
    country: null,
    countryKey: null,
    countryAliases: [],
  }
  const trimmed = place.trim()
  if (!trimmed) return empty
  const parts = trimmed
    .split(',')
    .map((part) => part.trim())
    .filter((part) => part.length > 0)
  const first = parts[0] ?? trimmed
  const second = parts[1] ?? ''
  const firstKey = normalizePhrase(first)
  const secondKey = normalizePhrase(second)
  const strippedKey = firstKey.endsWith(' state')
    ? firstKey.slice(0, -6).trim()
    : firstKey
  const directCity =
    CITY_TO_COUNTRY.get(firstKey) ?? CITY_TO_COUNTRY.get(strippedKey)
  const aliasCityKey = CITY_ALIAS_TARGETS.get(firstKey)
  const cityMatch =
    directCity ??
    (aliasCityKey !== undefined ? CITY_TO_COUNTRY.get(aliasCityKey) : undefined)
  const secondCountry = secondKey
    ? (COUNTRY_LOOKUP.get(secondKey) ?? null)
    : null

  if (cityMatch) {
    const country = secondCountry ?? cityMatch.country
    return {
      city: cityMatch.city,
      cityKey: normalizePhrase(cityMatch.city),
      cityAliases: cityAliasesFor(cityMatch.city),
      country,
      countryKey: normalizePhrase(country),
      countryAliases: countryAliasesFor(country),
    }
  }

  const firstCountry = firstKey ? COUNTRY_LOOKUP.get(firstKey) : undefined
  if (firstCountry !== undefined) {
    return {
      city: null,
      cityKey: null,
      cityAliases: [],
      country: firstCountry,
      countryKey: normalizePhrase(firstCountry),
      countryAliases: countryAliasesFor(firstCountry),
    }
  }

  const city = first
  const country = secondCountry
  return {
    city,
    cityKey: firstKey,
    cityAliases: [],
    country,
    countryKey: country ? normalizePhrase(country) : null,
    countryAliases: country ? countryAliasesFor(country) : [],
  }
}

export const ARTFORM_LABELS: Readonly<Record<Medium, string>> = {
  music: 'Music',
  drawings: 'Drawings',
  paintings: 'Paintings',
  photography: 'Photography',
  film: 'Film',
  fashion: 'Fashion',
}

const ARTFORM_ALIASES: Readonly<Record<string, readonly string[]>> = {
  music: [
    'song',
    'songs',
    'tune',
    'tunes',
    'track',
    'tracks',
    'audio',
    'sound',
  ],
  drawings: [
    'drawing',
    'drawings',
    'sketch',
    'sketches',
    'illustration',
    'illustrations',
    'art',
    'artwork',
  ],
  paintings: [
    'painting',
    'paintings',
    'paint',
    'paints',
    'canvas',
    'art',
    'artwork',
  ],
  photography: [
    'photo',
    'photos',
    'photograph',
    'photographs',
    'picture',
    'pictures',
    'camera',
    'art',
    'artwork',
  ],
  film: [
    'movie',
    'movies',
    'film',
    'films',
    'video',
    'videos',
    'cinema',
    'art',
  ],
  fashion: [
    'clothes',
    'clothing',
    'outfit',
    'outfits',
    'designer',
    'designers',
    'art',
    'artwork',
  ],
}

const KIND_ALIASES: Readonly<Record<string, readonly string[]>> = {
  song: ['song', 'songs', 'music', 'track', 'tracks', 'tune', 'tunes', 'audio'],
  picture: [
    'picture',
    'pictures',
    'image',
    'images',
    'artwork',
    'art',
    'visual',
  ],
  film: ['film', 'films', 'movie', 'movies', 'video', 'videos', 'cinema'],
}

const GENRE_ALIASES: Readonly<Record<string, readonly string[]>> = {
  highlife: ['high life', 'hi life', 'hi-life'],
  afrobeats: ['afrobeat', 'afro beat', 'afro beats', 'afro-beat', 'afro-beats'],
  amapiano: ['ama piano', 'ama-piano'],
  gospel: ['church', 'worship'],
  'hip hop': ['hiphop', 'hip hop', 'rap'],
  juju: ['ju ju'],
  soul: ['rnb'],
  folk: ['traditional'],
  portrait: ['portraits', 'face', 'faces'],
  figure: ['figures', 'life drawing'],
  ink: ['pen'],
  comic: ['comics', 'cartoon', 'cartoons'],
  charcoal: ['sketch'],
  abstract: ['abstraction'],
  landscape: ['landscapes', 'scenery'],
  'daily life': ['everyday', 'slice of life'],
  street: ['streets'],
  night: ['nights', 'evening', 'nocturnal'],
  coast: ['coastal', 'beach', 'beaches', 'sea', 'ocean'],
  documentary: ['docu', 'docs'],
  drama: ['dramatic'],
  comedy: ['funny', 'humour', 'humor'],
  animation: ['animated'],
  'everyday wear': ['casual wear', 'casual', 'day wear'],
  'occasion wear': ['occasion', 'party wear', 'formal wear', 'formal'],
  beadwork: ['beads', 'beaded'],
  streetwear: ['street wear'],
}

const LANGUAGE_ALIASES: Readonly<Record<string, readonly string[]>> = {
  igbo: ['ibo'],
  pidgin: ['broken'],
  swahili: ['kiswahili'],
  zulu: ['isizulu'],
  xhosa: ['isixhosa'],
  edo: ['bini'],
  fulani: ['fulfulde'],
  setswana: ['tswana'],
}

export function artformAliases(medium: string): readonly string[] {
  return ARTFORM_ALIASES[medium] ?? []
}

export function kindAliases(kind: string): readonly string[] {
  return KIND_ALIASES[kind] ?? []
}

export function genreAliases(genre: string): readonly string[] {
  return GENRE_ALIASES[normalizePhrase(genre)] ?? []
}

export function languageAliases(language: string): readonly string[] {
  return LANGUAGE_ALIASES[normalizePhrase(language)] ?? []
}
