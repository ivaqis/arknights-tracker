export interface CharacterData {
    id: string;
    name: string;
    rarity: number;
    element: string;
    class: string;
    weapon: string;
    birthDate: string;
    gameId: string;
    apiId: string | null;
    readonly isForesight?: boolean;
}export const characters: Record<string, CharacterData> = {
  endministrator2: {
    id: "endministrator2",
    name: "Endministrator",
    rarity: 6,
    element: "physical",
    class: "guard",
    weapon: "sword",
    birthDate: "",
    apiId: "93e76fbbc07f7b480cfe0870c6414494",
    gameId: "chr_0002_endminm"
  },
  endministrator1: {
    id: "endministrator1",
    name: "Endministrator",
    rarity: 6,
    element: "physical",
    class: "guard",
    weapon: "sword",
    birthDate: "",
    apiId: "27e807f4caa5c4a9429bcb99760c0302",
    gameId: "chr_0003_endminf"
  },
  perlica: {
    id: "perlica",
    name: "Perlica",
    rarity: 5,
    element: "electric",
    class: "caster",
    weapon: "artsUnit",
    birthDate: "10-03",
    apiId: "c4cf7541c23c93f991e2e464ee18bb18",
    gameId: "chr_0004_pelica"
  },
  chenQianyu: {
    id: "chenQianyu",
    name: "Chen Qianyu",
    rarity: 5,
    element: "physical",
    class: "guard",
    weapon: "sword",
    birthDate: "18-08",
    apiId: "ad1607a2d5a203b1e95762ff0d911bcd",
    gameId: "chr_0005_chen"
  },
  ardelia: {
    id: "ardelia",
    name: "Ardelia",
    rarity: 6,
    element: "nature",
    class: "supporter",
    weapon: "artsUnit",
    birthDate: "18-10",
    apiId: "bfb4ba13f819568c69c2ae46d8f5b869",
    gameId: "chr_0025_ardelia"
  },
  ember: {
    id: "ember",
    name: "Ember",
    rarity: 6,
    element: "heat",
    class: "defender",
    weapon: "greatSword",
    birthDate: "10-04",
    apiId: "ce97268e7469e004a3e7a81e4b09a025",
    gameId: "chr_0009_azrila"
  },
  lastRite: {
    id: "lastRite",
    name: "Last Rite",
    rarity: 6,
    element: "cryo",
    class: "striker",
    weapon: "greatSword",
    birthDate: "12-11",
    apiId: "12ccf3692d76c7bddd3ef84eddd3f3c1",
    gameId: "chr_0026_lastrite"
  },
  lifeng: {
    id: "lifeng",
    name: "Lifeng",
    rarity: 6,
    element: "physical",
    class: "guard",
    weapon: "polearm",
    birthDate: "16-07",
    apiId: "8d94026ab55f7a869288db04631434a3",
    gameId: "chr_0015_lifeng"
  },
  pogranichnik: {
    id: "pogranichnik",
    name: "Pogranichnik",
    rarity: 6,
    element: "physical",
    class: "vanguard",
    weapon: "sword",
    birthDate: "23-07",
    apiId: "9c4a116d4dba884c3db9b7f46ea7ea20",
    gameId: "chr_0029_pograni"
  },
  alesh: {
    id: "alesh",
    name: "Alesh",
    rarity: 5,
    element: "cryo",
    class: "vanguard",
    weapon: "sword",
    birthDate: "01-09",
    apiId: "7e6df1575604cc5872590f22af757e40",
    gameId: "chr_0024_deepfin"
  },
  arclight: {
    id: "arclight",
    name: "Arclight",
    rarity: 5,
    element: "electric",
    class: "vanguard",
    weapon: "sword",
    birthDate: "03-01",
    apiId: "00ff4c582aeeafc237695f81e36969b4",
    gameId: "chr_0007_ikut"
  },
  avywenna: {
    id: "avywenna",
    name: "Avywenna",
    rarity: 5,
    element: "electric",
    class: "striker",
    weapon: "polearm",
    birthDate: "25-10",
    apiId: "e7b91cae9108d01f550922498747a45e",
    gameId: "chr_0012_avywen"
  },
  daPan: {
    id: "daPan",
    name: "Da Pan",
    rarity: 5,
    element: "physical",
    class: "striker",
    weapon: "greatSword",
    birthDate: "19-05",
    apiId: "55ab3b3d98fa76a045347d29da1abbca",
    gameId: "chr_0018_dapan"
  },
  snowshine: {
    id: "snowshine",
    name: "Snowshine",
    rarity: 5,
    element: "cryo",
    class: "defender",
    weapon: "greatSword",
    birthDate: "19-12",
    apiId: "06ba43ff26befc881fd106eaa5ef1b81",
    gameId: "chr_0014_aurora"
  },
  wulfgard: {
    id: "wulfgard",
    name: "Wulfgard",
    rarity: 5,
    element: "heat",
    class: "caster",
    weapon: "handcannon",
    birthDate: "16-11",
    apiId: "26e3cc73ac23deb8f6a875038d2243ff",
    gameId: "chr_0006_wolfgd"
  },
  xaihi: {
    id: "xaihi",
    name: "Xaihi",
    rarity: 5,
    element: "cryo",
    class: "supporter",
    weapon: "artsUnit",
    birthDate: "16-05",
    apiId: "3839d35948216cc09368cd62167c7368",
    gameId: "chr_0011_seraph"
  },
  akekuri: {
    id: "akekuri",
    name: "Akekuri",
    rarity: 4,
    element: "heat",
    class: "vanguard",
    weapon: "sword",
    birthDate: "31-03",
    apiId: "a0591d65311b190e7d5e09faa0ed1cdd",
    gameId: "chr_0019_karin"
  },
  antal: {
    id: "antal",
    name: "Antal",
    rarity: 4,
    element: "electric",
    class: "supporter",
    weapon: "artsUnit",
    birthDate: "10-04",
    apiId: "1b441436fd73326614cfcd14c640e068",
    gameId: "chr_0023_antal"
  },
  catcher: {
    id: "catcher",
    name: "Catcher",
    rarity: 4,
    element: "physical",
    class: "defender",
    weapon: "greatSword",
    birthDate: "16-08",
    apiId: "e6c2a3e9f0b1917eb0b1fe29a4b94b3d",
    gameId: "chr_0020_meurs"
  },
  estella: {
    id: "estella",
    name: "Estella",
    rarity: 4,
    element: "cryo",
    class: "guard",
    weapon: "polearm",
    birthDate: "09-04",
    apiId: "50515754ef6085bb6a8ddc21ab18a825",
    gameId: "chr_0021_whiten"
  },
  fluorite: {
    id: "fluorite",
    name: "Fluorite",
    rarity: 4,
    element: "nature",
    class: "caster",
    weapon: "handcannon",
    birthDate: "21-06",
    apiId: "bcb564ed05eb0912d4b0f86d1e193c9f",
    gameId: "chr_0022_bounda"
  },
  laevatain: {
    id: "laevatain",
    name: "Laevatain",
    rarity: 6,
    element: "heat",
    class: "striker",
    weapon: "sword",
    birthDate: "",
    apiId: "0b199a0eaae5a9b37a5d3c990b6c8bca",
    gameId: "chr_0016_laevat"
  },
  yvonne: {
    id: "yvonne",
    name: "Yvonne",
    rarity: 6,
    element: "cryo",
    class: "striker",
    weapon: "handcannon",
    birthDate: "09-05",
    apiId: "05047b063867199b953b30ac8df9a853",
    gameId: "chr_0017_yvonne"
  },
  gilberta: {
    id: "gilberta",
    name: "Gilberta",
    rarity: 6,
    element: "nature",
    class: "supporter",
    weapon: "artsUnit",
    birthDate: "28-11",
    apiId: "0295282ff895bd1b7242d137da99dc94",
    gameId: "chr_0013_aglina"
  },
  tangtang: {
    id: "tangtang",
    name: "Tangtang",
    rarity: 6,
    element: "cryo",
    class: "caster",
    weapon: "handcannon",
    birthDate: "21-06",
    apiId: "ee3bf7197a05580397b45ba2fb1de28e",
    gameId: "chr_0027_tangtang"
  },
  rossi: {
    id: "rossi",
    name: "Rossi",
    rarity: 6,
    element: "physical",
    class: "guard",
    weapon: "sword",
    birthDate: "10-03",
    apiId: "7572e50052976332fa7621ba7dd30c4e",
    gameId: "chr_0028_wulfa"
  },
  zhuangfy: {
    id: "zhuangfy",
    name: "Zhuang Fangyi",
    rarity: 6,
    element: "electric",
    class: "striker",
    weapon: "artsUnit",
    birthDate: "07-08",
    apiId: "c2fa8a588cab489795166bed5161fefc",
    gameId: "chr_0030_zhuangfy"
  },
  mifu: {
    id: "mifu",
    name: "Mi Fu",
    rarity: 6,
    element: "physical",
    class: "guard",
    weapon: "greatSword",
    birthDate: "09-07",
    apiId: "d3dcd2110b516c48c411e33911ece631",
    gameId: "chr_0031_mifu"
  },
  camille: {
    id: "camille",
    name: "Camille",
    rarity: 6,
    element: "heat",
    class: "vanguard",
    weapon: "polearm",
    birthDate: "20-11",
    apiId: "6f1c12e86229fe068ba70baef7ff0aa1",
    gameId: "chr_0033_camille"
  },
  arcane: {
    id: "arcane",
    name: "Arcane",
    rarity: 6,
    element: "nature",
    class: "caster",
    weapon: "artsUnit",
    birthDate: "07-07",
    apiId: "989411af662b6e9b3f0cef53e9d32f1a",
    gameId: "chr_0032_lizhiyan"
  },
  liino: {
    id: "liino",
    name: "Liino",
    rarity: 6,
    element: "electric",
    class: "supporter",
    weapon: "polearm",
    birthDate: "27-07",
    apiId: "",
    gameId: "chr_0035_liino"
  },
  typhoeus: {
    id: "typhoeus",
    name: "Typhoeus",
    rarity: 6,
    element: "nature",
    class: "striker",
    weapon: "artsUnit",
    birthDate: "13-01",
    apiId: "",
    gameId: "chr_0034_typhoea"
  },
  purrchena: {
    id: "purrchena",
    name: "Purrchena",
    rarity: 5,
    element: "physical",
    class: "defender",
    weapon: "sword",
    birthDate: "26-11",
    apiId: "",
    gameId: "chr_0038_purrche"
  },
  si: {
    id: "si",
    name: "Si",
    rarity: 6,
    element: "cryo",
    class: "supporter",
    weapon: "greatSword",
    birthDate: "10-09",
    apiId: "",
    gameId: "chr_0036_jsspsi"
  },
  argentFlow: {
    id: "argentFlow",
    name: "Argent Flow",
    rarity: 6,
    element: "electric",
    class: "guard",
    weapon: "sword",
    birthDate: "23-10",
    apiId: "",
    gameId: "chr_0037_minghe"
  },
  kay: {
    id: "kay",
    name: "Kay",
    rarity: 6,
    element: "nature",
    class: "vanguard",
    weapon: "polearm",
    birthDate: "25-02",
    apiId: "",
    gameId: "chr_0040_sweetpie"
  },
  mimino: {
    id: "mimino",
    name: "Mimino",
    rarity: 5,
    element: "physical",
    class: "supporter",
    weapon: "handcannon",
    birthDate: "29-03",
    apiId: "",
    gameId: "chr_0039_mimino"
  }
};
