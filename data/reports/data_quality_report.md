# Data Quality Report

## Summary

- 输入文件: `D:/butterfly-site/data/interim/gbif_normalized.csv`
- 总记录数: 21606
- scientificName 为空: 0
- canonicalName 为空: 0
- province 为空: 7335
- latitude 缺失: 8477
- longitude 缺失: 8477
- 重复记录: 7351
- hasGeospatialIssues=true: 22
- coordinateUncertaintyInMeters > 50000: 766

## taxonomicStatus 分布

```json
{
  "ACCEPTED": 18687,
  "SYNONYM": 2820,
  "PROVISIONALLY_ACCEPTED": 99
}
```

## taxonRank 分布

```json
{
  "species": 17389,
  "subspecies": 3092,
  "genus": 586,
  "unranked": 258,
  "variety": 232,
  "family": 28,
  "form": 21
}
```

## province 分布

```json
{
  "EMPTY": 7335,
  "Guangdong": 1971,
  "Yunnan": 1556,
  "Jiangsu": 1307,
  "Zhejiang": 1108,
  "Sichuan": 1071,
  "Shanghai": 623,
  "Hainan": 592,
  "Beijing": 569,
  "Fujian": 551,
  "Hubei": 462,
  "Shandong": 456,
  "Guangxi": 401,
  "Jiangxi": 335,
  "Guizhou": 284,
  "Hunan": 264,
  "Gansu": 239,
  "Anhui": 200,
  "Qinghai": 180,
  "Tibet": 169,
  "Taiwan": 159,
  "Shaanxi": 152,
  "Henan": 141,
  "Hebei": 120,
  "Xinjiang": 111,
  "Chongqing": 108,
  "Liaoning": 104,
  "Xinjiang Uyghur Autonomous Region": 86,
  "Jilin": 83,
  "Shanxi": 74,
  "Xizang": 72,
  "[Not Stated]": 70,
  "Heilongjiang": 64,
  "Xinjiang Uygur": 63,
  "Sichuan Province": 35,
  "Inner Mongolia": 34,
  "Tai Po": 27,
  "Zhejiang Province": 24,
  "Yunnan Province": 22,
  "Yuen Long": 21,
  "Hong Kong": 20,
  "Nei Mongol": 18,
  "Sichuan Sheng": 16,
  "Tianjin": 15,
  "North": 15,
  "Central": 13,
  "Shanghai Shi": 13,
  "Islands": 12,
  "Kansu": 12,
  "Szechwan (Sichuan)": 11,
  "Tuen Mun": 9,
  "Yunnan Sheng": 9,
  "Szechwan": 8,
  "Guangxi Zhuang": 8,
  "Guangxi Zhuangzu Zizhiqu": 8,
  "Sichuan province": 8,
  "Zheijiang": 7,
  "Forest Park": 7,
  "Zhejiang province": 7,
  "Sichuan, West China": 7,
  "Tibet Autonomous Region": 7,
  "Chekiang (Zhejiang)": 7,
  "Shisen sho": 6,
  "Na": 6,
  "Ilhas": 6,
  "Szechuan": 5,
  "Guangdong Province": 5,
  "Fung Yuen": 5,
  "Hubei Province": 5,
  "Liaoning Sheng": 5,
  "N.Qinghai": 4,
  "Hainan Island": 4,
  "Shichuan": 3,
  "Shan": 3,
  "Da Hinggan Ling": 3,
  "Kansuh": 3,
  "Qinqhai": 3,
  "Province": 2,
  "Kachin": 2,
  "C.Qinghai": 2,
  "Sichuan?": 2,
  "Tsuen Wan": 2,
  "S.Kansu": 2,
  "Prov Quingha": 2,
  "Shinjang Uyghur aptonom rayoni": 2,
  "Xinjiang Uyghur": 2,
  "Fukien": 2,
  "Kangting": 2,
  "Szesihuan": 2,
  "Heilongjiang Sheng": 2,
  "Koh Province": 2,
  "Tov": 2,
  "Ningxia Hui": 1,
  "Beijing Shi": 1,
  "Guluo": 1,
  "Sichwan": 1,
  "Mandžuuria": 1,
  "Tsinghai (Qinghai)": 1,
  "Gvangjsih Bouxcuengh Swcigih": 1,
  "Quinghai": 1
}
```
