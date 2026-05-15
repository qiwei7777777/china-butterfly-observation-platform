import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

const NOW = new Date("2026-03-15T10:00:00.000Z");

async function main() {
  await prisma.collectionTarget.deleteMany();
  await prisma.mediaAsset.deleteMany();
  await prisma.observationRecord.deleteMany();
  await prisma.observationEvent.deleteMany();
  await prisma.taxonDistribution.deleteMany();
  await prisma.taxonReference.deleteMany();
  await prisma.reference.deleteMany();
  await prisma.taxonDescription.deleteMany();
  await prisma.vernacularName.deleteMany();
  await prisma.taxon.deleteMany();
  await prisma.administrativeRegion.deleteMany();
  await prisma.user.deleteMany();

  const user = await prisma.user.create({
    data: {
      id: "user-admin",
      email: "admin@butterfly.cn",
      username: "admin",
      passwordHash: "dev-only",
      role: "admin",
      displayName: "管理员"
    }
  });

  const china = await prisma.administrativeRegion.create({
    data: {
      id: "region-cn",
      regionName: "中国",
      regionCode: "CN",
      regionLevel: "country",
      centerLatitude: 35,
      centerLongitude: 103,
      sortOrder: 0,
      isActive: true
    }
  });

  const provinces = await Promise.all([
    prisma.administrativeRegion.create({
      data: {
        id: "region-yn",
        parentRegionId: china.id,
        regionName: "云南省",
        regionCode: "CN-YN",
        regionLevel: "province",
        centerLatitude: 25.04,
        centerLongitude: 102.71,
        sortOrder: 1,
        isActive: true
      }
    }),
    prisma.administrativeRegion.create({
      data: {
        id: "region-gd",
        parentRegionId: china.id,
        regionName: "广东省",
        regionCode: "CN-GD",
        regionLevel: "province",
        centerLatitude: 23.13,
        centerLongitude: 113.27,
        sortOrder: 2,
        isActive: true
      }
    }),
    prisma.administrativeRegion.create({
      data: {
        id: "region-zj",
        parentRegionId: china.id,
        regionName: "浙江省",
        regionCode: "CN-ZJ",
        regionLevel: "province",
        centerLatitude: 30.27,
        centerLongitude: 120.15,
        sortOrder: 3,
        isActive: true
      }
    })
  ]);

  const order = await prisma.taxon.create({
    data: {
      id: "taxon-order-lepidoptera",
      scientificName: "Lepidoptera",
      canonicalName: "Lepidoptera",
      chineseName: "鳞翅目",
      taxonRank: "order",
      taxonomicStatus: "accepted",
      kingdom: "Animalia",
      phylum: "Arthropoda",
      className: "Insecta",
      orderName: "Lepidoptera",
      isButterfly: true
    }
  });

  const families = await Promise.all([
    prisma.taxon.create({
      data: {
        id: "taxon-family-papilionidae",
        parentTaxonId: order.id,
        scientificName: "Papilionidae",
        canonicalName: "Papilionidae",
        chineseName: "凤蝶科",
        taxonRank: "family",
        taxonomicStatus: "accepted",
        kingdom: "Animalia",
        phylum: "Arthropoda",
        className: "Insecta",
        orderName: "Lepidoptera",
        family: "Papilionidae",
        isButterfly: true
      }
    }),
    prisma.taxon.create({
      data: {
        id: "taxon-family-nymphalidae",
        parentTaxonId: order.id,
        scientificName: "Nymphalidae",
        canonicalName: "Nymphalidae",
        chineseName: "蛱蝶科",
        taxonRank: "family",
        taxonomicStatus: "accepted",
        kingdom: "Animalia",
        phylum: "Arthropoda",
        className: "Insecta",
        orderName: "Lepidoptera",
        family: "Nymphalidae",
        isButterfly: true
      }
    })
  ]);

  const genera = await Promise.all([
    prisma.taxon.create({
      data: {
        id: "taxon-genus-papilio",
        parentTaxonId: families[0].id,
        scientificName: "Papilio",
        canonicalName: "Papilio",
        chineseName: "凤蝶属",
        taxonRank: "genus",
        taxonomicStatus: "accepted",
        kingdom: "Animalia",
        phylum: "Arthropoda",
        className: "Insecta",
        orderName: "Lepidoptera",
        family: "Papilionidae",
        genus: "Papilio",
        isButterfly: true
      }
    }),
    prisma.taxon.create({
      data: {
        id: "taxon-genus-sasakia",
        parentTaxonId: families[1].id,
        scientificName: "Sasakia",
        canonicalName: "Sasakia",
        chineseName: "紫蛱蝶属",
        taxonRank: "genus",
        taxonomicStatus: "accepted",
        kingdom: "Animalia",
        phylum: "Arthropoda",
        className: "Insecta",
        orderName: "Lepidoptera",
        family: "Nymphalidae",
        genus: "Sasakia",
        isButterfly: true
      }
    })
  ]);

  const species = await Promise.all([
    prisma.taxon.create({
      data: {
        id: "taxon-species-bianor",
        parentTaxonId: genera[0].id,
        scientificName: "Papilio bianor",
        canonicalName: "Papilio bianor",
        chineseName: "玉带凤蝶",
        englishName: "Chinese Peacock",
        authorship: "Cramer, 1777",
        taxonRank: "species",
        taxonomicStatus: "accepted",
        kingdom: "Animalia",
        phylum: "Arthropoda",
        className: "Insecta",
        orderName: "Lepidoptera",
        family: "Papilionidae",
        genus: "Papilio",
        specificEpithet: "bianor",
        isButterfly: true
      }
    }),
    prisma.taxon.create({
      data: {
        id: "taxon-species-helenus",
        parentTaxonId: genera[0].id,
        scientificName: "Papilio helenus",
        canonicalName: "Papilio helenus",
        chineseName: "翠凤蝶",
        englishName: "Red Helen",
        authorship: "Linnaeus, 1758",
        taxonRank: "species",
        taxonomicStatus: "accepted",
        kingdom: "Animalia",
        phylum: "Arthropoda",
        className: "Insecta",
        orderName: "Lepidoptera",
        family: "Papilionidae",
        genus: "Papilio",
        specificEpithet: "helenus",
        isButterfly: true
      }
    }),
    prisma.taxon.create({
      data: {
        id: "taxon-species-charonda",
        parentTaxonId: genera[1].id,
        scientificName: "Sasakia charonda",
        canonicalName: "Sasakia charonda",
        chineseName: "大紫蛱蝶",
        englishName: "Great Purple Emperor",
        authorship: "Hewitson, 1863",
        taxonRank: "species",
        taxonomicStatus: "accepted",
        kingdom: "Animalia",
        phylum: "Arthropoda",
        className: "Insecta",
        orderName: "Lepidoptera",
        family: "Nymphalidae",
        genus: "Sasakia",
        specificEpithet: "charonda",
        isButterfly: true
      }
    })
  ]);

  await prisma.vernacularName.createMany({
    data: [
      {
        taxonId: species[0].id,
        languageCode: "zh",
        vernacularName: "玉带凤蝶",
        isPreferred: true,
        source: "示例名录"
      },
      {
        taxonId: species[2].id,
        languageCode: "zh",
        vernacularName: "大紫蛱蝶",
        isPreferred: true,
        source: "示例名录"
      }
    ]
  });

  await prisma.taxonDescription.createMany({
    data: [
      {
        taxonId: species[0].id,
        diagnosis: "后翅具明显尾突，翅面常具金属绿色光泽。",
        hostPlantsText: "芸香科植物",
        habitat: "低海拔林缘和园林",
        behavior: "常在湿地吸水",
        phenology: "3月至10月"
      },
      {
        taxonId: species[2].id,
        diagnosis: "雄蝶翅面紫色金属光泽明显。",
        hostPlantsText: "榆树属植物",
        habitat: "山地阔叶林",
        behavior: "常访树液",
        phenology: "6月至8月"
      }
    ]
  });

  const reference = await prisma.reference.create({
    data: {
      id: "ref-cn-butterfly",
      title: "中国蝴蝶分类与分布资料",
      authors: "示例研究组",
      year: 2022,
      sourceType: "database",
      citationText: "示例数据库引用"
    }
  });

  await prisma.taxonReference.createMany({
    data: [
      {
        taxonId: species[0].id,
        referenceId: reference.id,
        relationType: "taxonomy_source"
      },
      {
        taxonId: species[2].id,
        referenceId: reference.id,
        relationType: "distribution_source"
      }
    ]
  });

  await prisma.taxonDistribution.createMany({
    data: [
      {
        taxonId: species[0].id,
        regionId: provinces[0].id,
        distributionStatus: "present",
        sourceReferenceId: reference.id,
        note: "云南记录"
      },
      {
        taxonId: species[0].id,
        regionId: provinces[1].id,
        distributionStatus: "present",
        sourceReferenceId: reference.id,
        note: "广东记录"
      },
      {
        taxonId: species[1].id,
        regionId: provinces[1].id,
        distributionStatus: "present",
        sourceReferenceId: reference.id,
        note: "广东记录"
      },
      {
        taxonId: species[2].id,
        regionId: provinces[2].id,
        distributionStatus: "historical",
        sourceReferenceId: reference.id,
        note: "历史文献记录"
      }
    ]
  });

  const event1 = await prisma.observationEvent.create({
    data: {
      userId: user.id,
      eventDate: new Date("2026-03-08T00:00:00.000Z"),
      eventTime: "08:40",
      basisOfRecord: "HumanObservation",
      recordedBy: "示例调查员",
      identifiedBy: "示例调查员",
      samplingProtocol: "林缘样线",
      fieldNumber: "YN-20260308-01",
      locality: "西双版纳森林公园",
      regionId: provinces[0].id,
      decimalLatitude: 21.91,
      decimalLongitude: 101.27,
      coordinateUncertaintyInMeters: 30,
      geodeticDatum: "WGS84",
      elevationInMeters: 640,
      habitat: "常绿阔叶林",
      weather: "晴",
      notes: "春季调查"
    }
  });

  const event2 = await prisma.observationEvent.create({
    data: {
      userId: user.id,
      eventDate: new Date("2026-02-18T00:00:00.000Z"),
      eventTime: "10:10",
      basisOfRecord: "HumanObservation",
      recordedBy: "示例调查员",
      identifiedBy: "示例调查员",
      samplingProtocol: "城市公园巡查",
      fieldNumber: "GD-20260218-01",
      locality: "广州白云山",
      regionId: provinces[1].id,
      decimalLatitude: 23.19,
      decimalLongitude: 113.30,
      coordinateUncertaintyInMeters: 40,
      geodeticDatum: "WGS84",
      elevationInMeters: 260,
      habitat: "城市山地林",
      weather: "多云"
    }
  });

  const record1 = await prisma.observationRecord.create({
    data: {
      eventId: event1.id,
      taxonId: species[0].id,
      individualCount: 3,
      sex: "male",
      lifeStage: "adult",
      behavior: "吸水",
      identified: true,
      occurrenceStatus: "present",
      remarks: "个体活跃"
    }
  });

  const record2 = await prisma.observationRecord.create({
    data: {
      eventId: event2.id,
      taxonId: species[1].id,
      individualCount: 2,
      sex: "mixed",
      lifeStage: "adult",
      behavior: "访花",
      identified: true,
      occurrenceStatus: "present",
      remarks: "林缘巡飞"
    }
  });

  await prisma.mediaAsset.createMany({
    data: [
      {
        taxonId: species[0].id,
        observationEventId: event1.id,
        observationRecordId: record1.id,
        mediaType: "image",
        url: "https://images.unsplash.com/photo-1444464666168-49d633b86797?auto=format&fit=crop&w=1200&q=80",
        thumbnailUrl: "https://images.unsplash.com/photo-1444464666168-49d633b86797?auto=format&fit=crop&w=400&q=80",
        title: "玉带凤蝶",
        caption: "云南记录",
        photographer: "示例调查员",
        copyrightHolder: "示例调查员",
        license: "CC BY-NC 4.0",
        sourceReferenceId: reference.id,
        shotDate: NOW,
        sortOrder: 0,
        isPrimary: true
      },
      {
        taxonId: species[1].id,
        observationEventId: event2.id,
        observationRecordId: record2.id,
        mediaType: "image",
        url: "https://images.unsplash.com/photo-1452570053594-1b985d6ea890?auto=format&fit=crop&w=1200&q=80",
        thumbnailUrl: "https://images.unsplash.com/photo-1452570053594-1b985d6ea890?auto=format&fit=crop&w=400&q=80",
        title: "翠凤蝶",
        caption: "广东记录",
        photographer: "示例调查员",
        copyrightHolder: "示例调查员",
        license: "CC BY-NC 4.0",
        sourceReferenceId: reference.id,
        shotDate: NOW,
        sortOrder: 0,
        isPrimary: true
      }
    ]
  });

  await prisma.collectionTarget.create({
    data: {
      userId: user.id,
      taxonId: species[2].id,
      targetLevel: "priority",
      targetRegionId: provinces[2].id,
      notes: "年度补齐目标"
    }
  });

  console.log("Seed 完成：区域、分类、分布、观察与媒体数据已写入。");
}

main()
  .finally(async () => {
    await prisma.$disconnect();
  })
  .catch(async (error) => {
    console.error(error);
    await prisma.$disconnect();
    process.exit(1);
  });
