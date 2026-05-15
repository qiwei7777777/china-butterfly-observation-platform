import { CHINA_PROVINCES } from "../china-regions";
import { normalizeText } from "../name-utils";

export const REGION_ALIASES: Record<string, string> = {
  "beijing": "北京市",
  "tianjin": "天津市",
  "hebei": "河北省",
  "shanxi": "山西省",
  "inner mongolia": "内蒙古自治区",
  "nei mongol": "内蒙古自治区",
  "liaoning": "辽宁省",
  "jilin": "吉林省",
  "heilongjiang": "黑龙江省",
  "shanghai": "上海市",
  "jiangsu": "江苏省",
  "zhejiang": "浙江省",
  "anhui": "安徽省",
  "fujian": "福建省",
  "jiangxi": "江西省",
  "shandong": "山东省",
  "henan": "河南省",
  "hubei": "湖北省",
  "hunan": "湖南省",
  "guangdong": "广东省",
  "guangxi": "广西壮族自治区",
  "hainan": "海南省",
  "chongqing": "重庆市",
  "sichuan": "四川省",
  "guizhou": "贵州省",
  "yunnan": "云南省",
  "xizang": "西藏自治区",
  "tibet": "西藏自治区",
  "shaanxi": "陕西省",
  "gansu": "甘肃省",
  "qinghai": "青海省",
  "ningxia": "宁夏回族自治区",
  "ningxia hui": "宁夏回族自治区",
  "xinjiang": "新疆维吾尔自治区",
  "xinjiang uygur": "新疆维吾尔自治区",
  "taiwan": "台湾省",
  "hong kong": "香港特别行政区",
  "macau": "澳门特别行政区",
  "macao": "澳门特别行政区",
  "tai po": "香港特别行政区",
  "tuen mun": "香港特别行政区",
  "yuen long": "香港特别行政区",
  "north": "香港特别行政区",
  "islands": "香港特别行政区",
  "tsuen wan": "香港特别行政区",
  "ilhas": "澳门特别行政区"
};

const OUTSIDE_CHINA_REGION_KEYS = new Set([
  "kachin",
  "myanmar",
  "laos",
  "vietnam",
  "nepal",
  "india",
  "bhutan",
  "thailand",
  "russia",
  "mongolia",
  "japan",
  "korea"
]);

export function createRegionAliasMap() {
  const map = new Map<string, string>();

  for (const province of CHINA_PROVINCES) {
    const canonical = province.regionName;
    map.set(normalizeRegionKey(canonical), canonical);

    const short = canonical
      .replace("省", "")
      .replace("市", "")
      .replace("壮族自治区", "")
      .replace("回族自治区", "")
      .replace("维吾尔自治区", "")
      .replace("特别行政区", "")
      .replace("自治区", "");

    map.set(normalizeRegionKey(short), canonical);
  }

  map.set(normalizeRegionKey("内蒙古"), "内蒙古自治区");
  map.set(normalizeRegionKey("广西"), "广西壮族自治区");
  map.set(normalizeRegionKey("宁夏"), "宁夏回族自治区");
  map.set(normalizeRegionKey("新疆"), "新疆维吾尔自治区");
  map.set(normalizeRegionKey("西藏"), "西藏自治区");
  map.set(normalizeRegionKey("香港"), "香港特别行政区");
  map.set(normalizeRegionKey("澳门"), "澳门特别行政区");
  map.set(normalizeRegionKey("台湾"), "台湾省");

  for (const [alias, canonical] of Object.entries(REGION_ALIASES)) {
    map.set(normalizeRegionKey(alias), canonical);
  }

  return map;
}

export function normalizeRegionKey(value?: string) {
  return normalizeText(value)
    .toLowerCase()
    .replace(/\s+/g, " ")
    .replace(/[省市自治区特别行政区]/g, "")
    .trim();
}

export function isOutsideChinaRegionAlias(value?: string) {
  return OUTSIDE_CHINA_REGION_KEYS.has(normalizeRegionKey(value));
}
