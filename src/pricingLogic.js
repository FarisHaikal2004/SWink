const bookletPageRates = {
  A6: 0.2,
  A5: 0.4,
  A4: 0.7,
  A3: 1.2,
};

const nameCardBasePrices = {
  "Paper Artcard 250 gsm": { "Single Sided": 15, "Double Sided": 18 },
  "Paper Artcard 310 gsm": { "Single Sided": 20, "Double Sided": 25 },
  "Linen 250 gsm": { "Single Sided": 30, "Double Sided": 35 },
  "Kraft 250 gsm": { "Single Sided": 20, "Double Sided": 25 },
};

const flyerRates = {
  A5: [
    { max: 99, rate: 0.5 },
    { max: 199, rate: 0.45 },
    { max: 299, rate: 0.42 },
    { max: 399, rate: 0.41 },
    { max: 499, rate: 0.4 },
    { max: Infinity, rate: 0.35 },
  ],
  A4: [
    { max: 99, rate: 0.9 },
    { max: 199, rate: 0.85 },
    { max: 299, rate: 0.83 },
    { max: 399, rate: 0.8 },
    { max: 499, rate: 0.79 },
    { max: Infinity, rate: 0.7 },
  ],
};

const quantityRules = {
  "Flyers / Brochures": { minimum: 50, maximum: 10000, bundleSize: 50 },
  "Name Card": { minimum: 100, maximum: 5000, bundleSize: 100 },
};

const giftMinimumQuantities = {
  "Custom Keychain": 5,
  Lanyard: 2,
  "Non-Woven Bag": 50,
};

const clothingRates = {
  "T-Shirt": [
    { maximum: 9, price: 17 },
    { maximum: 99, price: 15 },
    { maximum: 499, price: 13 },
    { maximum: 999, price: 12 },
    { maximum: Infinity, price: 11 },
  ],
  "Polo Shirt": [
    { maximum: 9, price: 20 },
    { maximum: 99, price: 17 },
    { maximum: 499, price: 16 },
    { maximum: 999, price: 14 },
    { maximum: Infinity, price: 13 },
  ],
  Hoodie: [
    { maximum: 9, price: 45 },
    { maximum: 99, price: 43 },
    { maximum: 499, price: 42 },
    { maximum: 999, price: 41 },
    { maximum: Infinity, price: 40 },
  ],
  Sweatshirt: [
    { maximum: 9, price: 42 },
    { maximum: 99, price: 40 },
    { maximum: 499, price: 39 },
    { maximum: 999, price: 38 },
    { maximum: Infinity, price: 37 },
  ],
  Jacket: [
    { maximum: 9, price: 45 },
    { maximum: 99, price: 43 },
    { maximum: 499, price: 42 },
    { maximum: 999, price: 40 },
    { maximum: Infinity, price: 35 },
  ],
  Jersey: [
    { maximum: 9, price: 21 },
    { maximum: 99, price: 19 },
    { maximum: 499, price: 17 },
    { maximum: 999, price: 15 },
    { maximum: Infinity, price: 13 },
  ],
  Apron: [
    { maximum: 9, price: 20 },
    { maximum: 99, price: 18 },
    { maximum: 499, price: 15 },
    { maximum: 999, price: 14 },
    { maximum: Infinity, price: 12 },
  ],
};

const clothingExtraSizeRates = {
  "3XL": 2,
  "4XL": 3,
  "5XL": 4,
  "6XL": 5,
  "7XL": 6,
  "8XL": 7,
  "9XL": 8,
  "10XL": 9,
};

const clothingAddOnRates = {
  Collar: 2,
};

function positiveNumber(value) {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

function positiveInteger(value) {
  const parsed = positiveNumber(value);
  return parsed !== null && Number.isInteger(parsed) ? parsed : null;
}

function tieredPrice(quantity, tiers) {
  return tiers.find(({ maximum }) => quantity <= maximum)?.price ?? null;
}

function roundCurrency(amount) {
  return Math.round((amount + Number.EPSILON) * 100) / 100;
}

function areaPrice(details, rate) {
  const width = positiveNumber(details.width);
  const height = positiveNumber(details.height);
  const quantity = positiveNumber(details.quantity);
  if (width === null || height === null || quantity === null) return null;
  return width * height * rate * quantity;
}

function priceBanner(details) {
  const quantity = positiveNumber(details.quantity);
  if (quantity === null) return null;

  if (details.product === "Roll-Up Banner") return quantity * 150;
  if (details.product === "Backdrop") return areaPrice(details, 0.05);
  if (details.product === "Banner" || details.product === "Bunting") {
    return areaPrice(details, 0.02);
  }
  return null;
}

function priceSticker(details) {
  const quantity = positiveNumber(details.quantity);
  if (quantity === null) return null;

  if (details.stickerType === "PVC Outdoor") return areaPrice(details, 0.06);

  const pricePerSheet = {
    Transparent: 10,
    Waterproof: 13,
    "Label Sticker": 5,
  }[details.stickerType];
  return pricePerSheet === undefined ? null : pricePerSheet * quantity;
}

function priceBooklet(details) {
  const quantity = positiveNumber(details.quantity);
  const pages = positiveNumber(details.numberOfPages);
  const pageRate = bookletPageRates[details.sizing];
  if (
    quantity === null ||
    quantity < 10 ||
    pages === null ||
    !Number.isInteger(pages) ||
    pages < 6 ||
    pageRate === undefined ||
    !details.coverMaterial ||
    !details.bindingOption
  ) {
    return null;
  }

  const largeFormat = details.sizing === "A4" || details.sizing === "A3";
  const addonRate = largeFormat ? 2 : 1;
  const coverAddon = details.coverMaterial === "Hard Cover" ? addonRate : 0;
  const bindingAddon =
    details.bindingOption === "Saddle Stitch" ? 0 : addonRate;
  return pages * pageRate * quantity + (coverAddon + bindingAddon) * quantity;
}

function priceNameCard(details) {
  const quantity = positiveNumber(details.quantity);
  const sidedPrices = nameCardBasePrices[details.paperOption];
  const basePrice = sidedPrices?.[details.printing];
  if (
    quantity === null ||
    quantity < 100 ||
    quantity > 5000 ||
    basePrice === undefined ||
    !details.cardOrientation ||
    !details.corners ||
    !details.lamination
  ) {
    return null;
  }

  const hundreds = Math.ceil(quantity / 100);
  const regularExtraHundreds = Math.min(Math.max(hundreds - 1, 0), 4);
  const premiumExtraHundreds = Math.max(hundreds - 5, 0);
  const tierPrice =
    basePrice + regularExtraHundreds * 10 + premiumExtraHundreds * 5;
  const cornerAddon = details.corners === "Rounded" ? 3 : 0;
  const laminationAddon = details.lamination === "None" ? 0 : 5;
  return tierPrice + (cornerAddon + laminationAddon) * hundreds;
}

function priceFlyers(details) {
  const quantity = positiveNumber(details.quantity);
  const sizeRates = flyerRates[details.size];
  if (
    quantity === null ||
    quantity < 50 ||
    quantity > 10000 ||
    !sizeRates ||
    !details.sidedness ||
    !details.foldType ||
    !details.paper
  ) {
    return null;
  }

  const tier = sizeRates.find(({ max }) => quantity <= max);
  const sidednessAddon = details.sidedness === "Double Sided" ? 3 : 0;
  const foldAddon = details.foldType === "None" ? 0 : 5;
  const paperAddon =
    details.paper === "157 gsm" ? 3 : details.paper === "210 gsm" ? 5 : 0;
  return quantity * tier.rate + sidednessAddon + foldAddon + paperAddon;
}

function priceGift(details) {
  const quantity = positiveInteger(details.quantity);
  if (quantity === null) return null;

  switch (details.product) {
    case "Mug": {
      if (!["Yes", "No"].includes(details.packaging)) return null;
      const unitPrice = tieredPrice(quantity, [
        { maximum: 9, price: 10 },
        { maximum: 49, price: 8 },
        { maximum: Infinity, price: 7 },
      ]);
      const packagingAddon = details.packaging === "Yes" ? 2 : 0;
      return (unitPrice + packagingAddon) * quantity;
    }
    case "Badge Keychain": {
      const unitPrice = tieredPrice(quantity, [
        { maximum: 9, price: 3 },
        { maximum: Infinity, price: 2 },
      ]);
      return unitPrice * quantity;
    }
    case "Custom Keychain":
      return quantity < 5 ? null : quantity * 5;
    case "Lanyard": {
      if (quantity < 2) return null;
      const unitPrice = tieredPrice(quantity, [
        { maximum: 9, price: 6 },
        { maximum: 49, price: 5 },
        { maximum: Infinity, price: 4 },
      ]);
      return unitPrice * quantity;
    }
    case "Notebook": {
      const pages = positiveInteger(details.pageCount);
      if (
        pages === null ||
        !["Hard Cover", "Soft Cover"].includes(details.cover) ||
        !["Box packaging", "Plastic packaging"].includes(details.packaging)
      ) {
        return null;
      }

      const pageAddon = Math.ceil(Math.max(0, pages - 100) / 4) * 2;
      const coverAddon = details.cover === "Hard Cover" ? 3 : 0;
      const packagingAddon = details.packaging === "Box packaging" ? 2 : 0;
      return (15 + pageAddon + coverAddon + packagingAddon) * quantity;
    }
    case "Pen": {
      if (!["Hard box", "Paper box"].includes(details.packaging)) return null;
      const unitPrice = tieredPrice(quantity, [
        { maximum: 49, price: 5 },
        { maximum: 99, price: 3 },
        { maximum: 499, price: 2.5 },
        { maximum: Infinity, price: 2 },
      ]);
      const packagingAddon = details.packaging === "Hard box" ? 4 : 2;
      return (unitPrice + packagingAddon) * quantity;
    }
    case "Tumbler": {
      if (!["Yes", "No"].includes(details.packaging)) return null;
      const packagingAddon = details.packaging === "Yes" ? 5 : 0;
      return (15 + packagingAddon) * quantity;
    }
    case "Calendar": {
      const calendarType = details.calendarType;
      let unitPrice;
      if (calendarType === "Horse/Islamic Calendar") {
        const pricesBySize = {
          Mini: [
            { maximum: 9, price: 3 },
            { maximum: 49, price: 2 },
            { maximum: Infinity, price: 1.5 },
          ],
          Big: [
            { maximum: 9, price: 5 },
            { maximum: 49, price: 3 },
            { maximum: Infinity, price: 2.5 },
          ],
        };
        const sizePrices = pricesBySize[details.calendarSize];
        if (!sizePrices) return null;
        unitPrice = tieredPrice(quantity, sizePrices);
      } else if (calendarType === "Desk Calendar") {
        unitPrice = tieredPrice(quantity, [
          { maximum: 9, price: 20 },
          { maximum: 49, price: 15 },
          { maximum: 99, price: 12 },
          { maximum: Infinity, price: 9 },
        ]);
      } else if (calendarType === "Tent Calendar") {
        unitPrice = tieredPrice(quantity, [
          { maximum: 9, price: 4 },
          { maximum: 49, price: 3 },
          { maximum: Infinity, price: 2 },
        ]);
      } else {
        return null;
      }
      return unitPrice * quantity;
    }
    case "Non-Woven Bag": {
      const unitPrice = {
        "25x35 cm": 3,
        "35x40 cm": 4,
      }[details.size];
      return quantity < 50 || unitPrice === undefined
        ? null
        : unitPrice * quantity;
    }
    default:
      return null;
  }
}

function priceClothing(details) {
  const tiers = clothingRates[details.clothingType];
  if (!tiers) return null;

  let quantity;
  let extraSizeTotal = 0;
  let kidsSizeDiscount = 0;
  if (details.clothingType !== "Apron") {
    if (!details.sizeQuantities || typeof details.sizeQuantities !== "object" || Array.isArray(details.sizeQuantities)) return null;
    quantity = 0;
    for (const [size, rate] of Object.entries(clothingExtraSizeRates)) {
      const rawSizeQuantity = details.sizeQuantities[size];
      const sizeQuantity = rawSizeQuantity === undefined || rawSizeQuantity === "" ? 0 : Number(rawSizeQuantity);
      if (!Number.isInteger(sizeQuantity) || sizeQuantity < 0) return null;
      quantity += sizeQuantity;
      extraSizeTotal += sizeQuantity * rate;
    }
    for (const size of ["XS", "S", "M", "L", "XL", "2XL"]) {
      const rawSizeQuantity = details.sizeQuantities[size];
      const sizeQuantity = rawSizeQuantity === undefined || rawSizeQuantity === "" ? 0 : Number(rawSizeQuantity);
      if (!Number.isInteger(sizeQuantity) || sizeQuantity < 0) return null;
      quantity += sizeQuantity;
    }
    if (!details.kidsSizeQuantities || typeof details.kidsSizeQuantities !== "object" || Array.isArray(details.kidsSizeQuantities)) return null;
    const kidsSizeOptions = [
      "20 (1-2y)",
      "22 (3-4y)",
      "24 (5-6y)",
      "26 (7-8y)",
      "28 (9-10y)",
      "30 (11-12y)",
      "32 (13-14y)",
      "34 (15-16y)",
    ];
    for (const size of kidsSizeOptions) {
      const rawSizeQuantity = details.kidsSizeQuantities[size];
      const sizeQuantity = rawSizeQuantity === undefined || rawSizeQuantity === "" ? 0 : Number(rawSizeQuantity);
      if (!Number.isInteger(sizeQuantity) || sizeQuantity < 0) return null;
      quantity += sizeQuantity;
      kidsSizeDiscount += sizeQuantity * 2;
    }
  } else {
    quantity = positiveInteger(details.quantity);
  }
  if (quantity === null || quantity < 1) return null;

  const basePrice = tieredPrice(quantity, tiers);
  let cutTotal = 0;
  if (details.clothingType !== "Apron") {
    if (details.cut === "Long Sleeve (+RM2/pc)") cutTotal = 2 * quantity;
    if (details.cut === "Muslimah (+RM5/pc)") cutTotal = 5 * quantity;
  }
  const addOns = details.addOns ?? [];
  if (!Array.isArray(addOns)) return null;

  let assignedQuantity = 0;
  let addOnTotal = 0;
  for (const addOn of addOns) {
    if (!addOn || typeof addOn !== "object" || Array.isArray(addOn)) return null;
    if (addOn.type === "Collar") {
      addOnTotal += 2 * quantity;
      continue;
    }

    const addOnQuantity = positiveInteger(addOn.quantity);
    if (addOnQuantity === null) return null;

    let rate;
    if (addOn.type === "Extra Size") {
      rate = clothingExtraSizeRates[addOn.size];
    } else if (Object.hasOwn(clothingAddOnRates, addOn.type)) {
      rate = clothingAddOnRates[addOn.type];
    }
    if (rate === undefined) return null;

    assignedQuantity += addOnQuantity;
    if (assignedQuantity > quantity) return null;
    addOnTotal += rate * addOnQuantity;
  }

  return basePrice * quantity + extraSizeTotal - kidsSizeDiscount + cutTotal + addOnTotal;
}

export function calculateEstimatedPrice(serviceType, details = {}) {
  let amount;

  switch (serviceType) {
    case "Clothing":
      amount = priceClothing(details);
      break;
    case "Banner":
      amount = priceBanner(details);
      break;
    case "Sticker":
      amount = priceSticker(details);
      break;
    case "Booklet":
      amount = priceBooklet(details);
      break;
    case "Name Card":
      amount = priceNameCard(details);
      break;
    case "Flyers / Brochures":
      amount = priceFlyers(details);
      break;
    case "Gifts & Corporate Items":
      amount = priceGift(details);
      break;
    default:
      return null;
  }

  return amount === null ? null : roundCurrency(amount);
}

export function getMinimumQuantity(serviceType, details = {}) {
  if (serviceType === "Booklet") return 10;
  return (
    quantityRules[serviceType]?.minimum ||
    giftMinimumQuantities[details.product] ||
    1
  );
}

export function getQuantityRules(serviceType, details = {}) {
  return quantityRules[serviceType] || {
    minimum: getMinimumQuantity(serviceType, details),
    maximum: null,
    bundleSize: 1,
  };
}

export function normalizeBundleQuantity(serviceType, value) {
  const rules = quantityRules[serviceType];
  if (!rules || value === undefined || String(value).trim() === "") return null;

  const quantity = Number(value);
  if (!Number.isFinite(quantity)) return null;

  let adjustedQuantity;
  let notice;
  if (quantity > rules.maximum) {
    adjustedQuantity = rules.maximum;
    notice = `Quantity capped at the maximum (${rules.maximum.toLocaleString("en-MY")} pcs).`;
  } else if (
    quantity < rules.minimum &&
    quantity % rules.bundleSize === 0
  ) {
    adjustedQuantity = rules.minimum;
    notice = `Quantity adjusted to the minimum (${rules.minimum} pcs).`;
  } else {
    adjustedQuantity = Math.max(
      rules.minimum,
      Math.ceil(quantity / rules.bundleSize) * rules.bundleSize,
    );
    if (adjustedQuantity > rules.maximum) adjustedQuantity = rules.maximum;
    notice = `Quantity adjusted to the nearest bundle (${rules.bundleSize} pcs).`;
  }

  return adjustedQuantity === quantity
    ? null
    : { quantity: adjustedQuantity, notice };
}
