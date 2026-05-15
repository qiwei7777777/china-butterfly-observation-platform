export type ProvinceRecord = {
  regionName: string;
  regionCode: string;
};

export const CHINA_REGION = {
  regionName: "中国",
  regionCode: "CN",
  regionLevel: "country",
  parentRegionName: ""
};

export const CHINA_PROVINCES: ProvinceRecord[] = [
  { regionName: "北京市", regionCode: "CN-BJ" },
  { regionName: "天津市", regionCode: "CN-TJ" },
  { regionName: "河北省", regionCode: "CN-HE" },
  { regionName: "山西省", regionCode: "CN-SX" },
  { regionName: "内蒙古自治区", regionCode: "CN-NM" },
  { regionName: "辽宁省", regionCode: "CN-LN" },
  { regionName: "吉林省", regionCode: "CN-JL" },
  { regionName: "黑龙江省", regionCode: "CN-HL" },
  { regionName: "上海市", regionCode: "CN-SH" },
  { regionName: "江苏省", regionCode: "CN-JS" },
  { regionName: "浙江省", regionCode: "CN-ZJ" },
  { regionName: "安徽省", regionCode: "CN-AH" },
  { regionName: "福建省", regionCode: "CN-FJ" },
  { regionName: "江西省", regionCode: "CN-JX" },
  { regionName: "山东省", regionCode: "CN-SD" },
  { regionName: "河南省", regionCode: "CN-HA" },
  { regionName: "湖北省", regionCode: "CN-HB" },
  { regionName: "湖南省", regionCode: "CN-HN" },
  { regionName: "广东省", regionCode: "CN-GD" },
  { regionName: "广西壮族自治区", regionCode: "CN-GX" },
  { regionName: "海南省", regionCode: "CN-HI" },
  { regionName: "重庆市", regionCode: "CN-CQ" },
  { regionName: "四川省", regionCode: "CN-SC" },
  { regionName: "贵州省", regionCode: "CN-GZ" },
  { regionName: "云南省", regionCode: "CN-YN" },
  { regionName: "西藏自治区", regionCode: "CN-XZ" },
  { regionName: "陕西省", regionCode: "CN-SN" },
  { regionName: "甘肃省", regionCode: "CN-GS" },
  { regionName: "青海省", regionCode: "CN-QH" },
  { regionName: "宁夏回族自治区", regionCode: "CN-NX" },
  { regionName: "新疆维吾尔自治区", regionCode: "CN-XJ" },
  { regionName: "台湾省", regionCode: "CN-TW" },
  { regionName: "香港特别行政区", regionCode: "CN-HK" },
  { regionName: "澳门特别行政区", regionCode: "CN-MO" }
];
