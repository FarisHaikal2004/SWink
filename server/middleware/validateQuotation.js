import { body, validationResult } from "express-validator";
import { unlink } from "node:fs/promises";

const clothingMaterialsByType = {
  "T-Shirt": ["Microfiber", "Cotton"],
  "Polo Shirt": ["Microfiber", "Polo Honeycomb"],
  Hoodie: ["Baby Terry", "Fleece"],
  Sweatshirt: ["Baby Terry", "Fleece"],
  Jacket: ["Tricot", "Lycra"],
  Jersey: ["Eyelet", "Interlock", "Lycra", "RJ", "Diamond", "MF Ultra"],
  Apron: ["Polyester Cotton"],
};
const standardClothingAddOnTypes = ["Collar"];
const clothingAddOnTypesByType = {
  "T-Shirt": standardClothingAddOnTypes,
  "Polo Shirt": standardClothingAddOnTypes,
  Jersey: standardClothingAddOnTypes,
  Sweatshirt: standardClothingAddOnTypes,
  Hoodie: standardClothingAddOnTypes,
  Jacket: standardClothingAddOnTypes,
  Apron: [],
};
const clothingExtraSizes = ["3XL", "4XL", "5XL", "6XL", "7XL", "8XL", "9XL", "10XL"];
const clothingSizes = ["XS", "S", "M", "L", "XL", "2XL", ...clothingExtraSizes];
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

const serviceFields = {
  Clothing: {
    clothingType: ["T-Shirt", "Polo Shirt", "Hoodie", "Sweatshirt", "Jacket", "Jersey", "Apron"],
    cut: ["Standard / Short Sleeve (RM0)", "Long Sleeve (+RM2/pc)", "Muslimah (+RM5/pc)"],
    printingMethod: ["Sublimation", "DTF Heat Press"],
    material: null,
    gsm: null,
    quantity: "number",
  },
  Banner: {
    product: ["Banner", "Bunting", "Backdrop", "Roll-Up Banner"],
    bannerSize: null,
    finishing: ["Eyelets / Hole", "Rope", "Pipe"],
    quantity: "number",
  },
  Sticker: {
    stickerType: ["Transparent", "Waterproof", "Label Sticker", "PVC Outdoor"],
    quantity: "number",
  },
  Booklet: {
    sizing: null,
    numberOfPages: "number",
    coverMaterial: ["Hard Cover", "Soft Cover"],
    contentMaterial: ["Simili", "Art Paper"],
    bindingOption: ["Wire-O-Ring", "Perfect Binding", "Saddle Stitch"],
    quantity: "number",
  },
  "Flyers / Brochures": {
    size: ["A4", "A5", "DL"],
    foldType: ["None", "Bi-Fold", "Tri-Fold", "Z-Fold"],
    paper: ["128 gsm", "157 gsm", "210 gsm"],
    quantity: "number",
  },
  "Gifts & Corporate Items": {
    product: ["Mug", "Keychain", "Lanyard", "Notebook", "Pen", "Tumbler", "USB Drive", "Calendar", "Non-Woven Bag"],
    printingMethod: ["UV Print", "Laser Engraving", "Sublimation", "Silkscreen"],
    quantity: "number",
    packaging: ["Yes", "No"],
  },
  "Name Card": {
    size: ["Standard", "Custom"],
    paper: ["260 gsm", "310 gsm", "Art Card", "Linen", "Kraft"],
    printing: ["Single Sided", "Double Sided"],
    corners: ["Square", "Rounded"],
    quantity: "number",
    lamination: ["Matte", "Gloss", "None"],
  },
};

const customerValidators = [
  body("neededBy")
    .exists({ values: "undefined" })
    .withMessage("Needed-by date is required")
    .bail()
    .isString()
    .withMessage("Needed-by date must be text")
    .bail()
    .isDate({ format: "YYYY-MM-DD", strictMode: true })
    .withMessage("Needed-by date must be a valid date")
    .bail()
    // One day of leeway, because the server may run in another time zone.
    .custom((value) => value >= new Date(Date.now() - 86_400_000).toISOString().slice(0, 10))
    .withMessage("Needed-by date cannot be in the past"),
  body("name")
    .exists({ values: "undefined" })
    .withMessage("Name is required")
    .bail()
    .isString()
    .withMessage("Name must be text")
    .bail()
    .trim()
    .notEmpty()
    .withMessage("Name is required")
    .bail()
    .matches(/^[\p{L} ]+$/u)
    .withMessage("Name may contain letters and spaces only"),
  body("phoneNumber")
    .exists({ values: "undefined" })
    .withMessage("Phone number is required")
    .bail()
    .isString()
    .withMessage("Phone number must be text")
    .bail()
    .matches(/^\d{10,12}$/)
    .withMessage("Phone number must contain 10 to 12 digits"),
  body("address")
    .exists({ values: "undefined" })
    .withMessage("Address is required")
    .bail()
    .isString()
    .withMessage("Address must be text")
    .bail()
    .trim()
    .isLength({ min: 10 })
    .withMessage("Address must be at least 10 characters"),
  body("company")
    .optional({ values: "undefined" })
    .isString()
    .withMessage("Company must be text")
    .bail()
    .trim()
    .customSanitizer((value) => value || null),
  body("remark")
    .optional({ values: "undefined" })
    .isString()
    .withMessage("Remark must be text")
    .bail()
    .trim()
    .customSanitizer((value) => value || null),
];

async function removeUploadedFiles(files) {
  for (const file of files) {
    try {
      await unlink(file.path);
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
    }
  }
}

export async function validateQuotation(req, res, next) {
  const files = req.files || [];
  let cart;
  const errors = [];

  await Promise.all(customerValidators.map((validator) => validator.run(req)));
  errors.push(
    ...validationResult(req).array().map(({ path, msg }) => ({
      field: path,
      message: msg,
    })),
  );

  try {
    cart = JSON.parse(req.body.cart);
  } catch {
    errors.push({ field: "cart", message: "Must be a valid JSON array" });
  }

  if (!Array.isArray(cart) || cart.length === 0) {
    errors.push({ field: "cart", message: "Add at least one item" });
  } else {
    cart.forEach((item, index) => {
      const serviceType = item?.service_type;
      if (typeof serviceType !== "string" || !Object.hasOwn(serviceFields, serviceType)) {
        errors.push({ field: `cart[${index}].service_type`, message: "Select a valid service type" });
        return;
      }
      const schema = serviceFields[serviceType];

      const details = item.item_details;
      if (!details || typeof details !== "object" || Array.isArray(details)) {
        errors.push({ field: `cart[${index}].item_details`, message: "Must be an object" });
        return;
      }

      for (const [field, rule] of Object.entries(schema)) {
        const value = details[field];
        const fieldName = `cart[${index}].item_details.${field}`;
        if (
          serviceType === "Clothing" &&
          ((details.clothingType === "Apron" && (field === "gsm" || field === "cut")) ||
            (details.clothingType !== "Apron" && field === "quantity"))
        ) {
          continue;
        }
        if (rule === "number") {
          if (!Number.isInteger(Number(value)) || Number(value) < 1) {
            errors.push({ field: fieldName, message: "Must be a whole number greater than 0" });
          }
        } else if (Array.isArray(rule)) {
          if (!rule.includes(value)) {
            errors.push({ field: fieldName, message: "Select a valid option" });
          }
        } else if (typeof value !== "string" || value.trim() === "") {
          errors.push({ field: fieldName, message: "This field is required" });
        }
      }

      if (serviceType === "Clothing") {
        const allowedMaterials = clothingMaterialsByType[details.clothingType];
        const allowedAddOns = clothingAddOnTypesByType[details.clothingType] || [];
        let effectiveQuantity = Number(details.quantity);
        if (!allowedMaterials?.includes(details.material)) {
          errors.push({
            field: `cart[${index}].item_details.material`,
            message: "Select a valid material for this clothing type",
          });
        }

        for (const field of ["kidsSize", "collar", "extraSize", "muslimah", "longSleeve"]) {
          if (Object.hasOwn(details, field)) {
            errors.push({
              field: `cart[${index}].item_details.${field}`,
              message: "Use the addOns array instead",
            });
          }
        }

        if (details.clothingType !== "Apron") {
          if (
            !details.sizeQuantities ||
            typeof details.sizeQuantities !== "object" ||
            Array.isArray(details.sizeQuantities)
          ) {
            errors.push({
              field: `cart[${index}].item_details.sizeQuantities`,
              message: "Must be an object containing size quantities",
            });
          } else {
            effectiveQuantity = 0;
            for (const size of clothingSizes) {
              const value = details.sizeQuantities[size];
              if (value !== undefined && value !== null && value !== "") {
                const quantity = Number(value);
                if (!Number.isInteger(quantity) || quantity < 0) {
                  errors.push({
                    field: `cart[${index}].item_details.sizeQuantities.${size}`,
                    message: "Must be a whole number of 0 or more",
                  });
                } else {
                  effectiveQuantity += quantity;
                }
              }
            }
            if (
              !details.kidsSizeQuantities ||
              typeof details.kidsSizeQuantities !== "object" ||
              Array.isArray(details.kidsSizeQuantities)
            ) {
              errors.push({
                field: `cart[${index}].item_details.kidsSizeQuantities`,
                message: "Must be an object containing Kids size quantities",
              });
            } else {
              for (const size of kidsSizeOptions) {
                const value = details.kidsSizeQuantities[size];
                if (value !== undefined && value !== null && value !== "") {
                  const quantity = Number(value);
                  if (!Number.isInteger(quantity) || quantity < 0) {
                    errors.push({
                      field: `cart[${index}].item_details.kidsSizeQuantities.${size}`,
                      message: "Must be a whole number of 0 or more",
                    });
                  } else {
                    effectiveQuantity += quantity;
                  }
                }
              }
            }
            if (effectiveQuantity < 1) {
              errors.push({
                field: `cart[${index}].item_details.sizeQuantities`,
                message: "Enter at least one size quantity",
              });
            }
          }
        }

        if (details.clothingType === "Apron") {
          if (Object.hasOwn(details, "kidsSizeQuantities")) {
            errors.push({
              field: `cart[${index}].item_details.kidsSizeQuantities`,
              message: "Kids size quantities are not available for Apron",
            });
          }
          if (Object.hasOwn(details, "addOns") && Array.isArray(details.addOns) && details.addOns.length > 0) {
            errors.push({
              field: `cart[${index}].item_details.addOns`,
              message: "Add-ons are not available for Apron",
            });
          } else if (Object.hasOwn(details, "addOns") && !Array.isArray(details.addOns)) {
            errors.push({
              field: `cart[${index}].item_details.addOns`,
              message: "Must be an array of add-on objects",
            });
          }
        } else if (!Array.isArray(details.addOns)) {
          errors.push({
            field: `cart[${index}].item_details.addOns`,
            message: "Must be an array of add-on objects",
          });
        } else {
          let assignedQuantity = 0;
          details.addOns.forEach((addOn, addOnIndex) => {
            const addOnField = `cart[${index}].item_details.addOns[${addOnIndex}]`;
            if (!addOn || typeof addOn !== "object" || Array.isArray(addOn)) {
              errors.push({ field: addOnField, message: "Must be an object" });
              return;
            }

            if (["Long Sleeve", "Muslimah"].includes(addOn.type)) {
              errors.push({
                field: `${addOnField}.type`,
                message: "Use the Cut / Sleeve field instead",
              });
            }

            if (!allowedAddOns.includes(addOn.type)) {
              errors.push({
                field: `${addOnField}.type`,
                message: `Add-on is not available for ${details.clothingType}`,
              });
            }

            if (addOn.type === "Collar" && Object.hasOwn(addOn, "quantity")) {
              errors.push({
                field: `${addOnField}.quantity`,
                message: "Collar is a bulk add-on and must not include a quantity",
              });
              return;
            }

            const addOnQuantity = Number(addOn.quantity);
            if (addOn.type !== "Collar" && (!Number.isInteger(addOnQuantity) || addOnQuantity < 1)) {
              errors.push({
                field: `${addOnField}.quantity`,
                message: "Must be a whole number greater than 0",
              });
            } else {
              assignedQuantity += addOnQuantity;
            }

            if (
              addOn.type === "Extra Size" &&
              !clothingExtraSizes.includes(addOn.size)
            ) {
              errors.push({
                field: `${addOnField}.size`,
                message: "Select a valid extra size",
              });
            } else if (
              addOn.type !== "Extra Size" &&
              Object.hasOwn(addOn, "size")
            ) {
              errors.push({
                field: `${addOnField}.size`,
                message: "Size is only valid for Extra Size add-ons",
              });
            }
          });

          const itemQuantity = effectiveQuantity;
          if (
            Number.isInteger(itemQuantity) &&
            itemQuantity > 0 &&
            assignedQuantity > itemQuantity
          ) {
            errors.push({
              field: `cart[${index}].item_details.addOns`,
              message: "Total add-on quantity cannot exceed item quantity",
            });
          }
        }
      }
    });

    if (files.length !== cart.length) {
      errors.push({ field: "artwork", message: "Upload one artwork file for each item" });
    }
  }

  if (errors.length > 0) {
    try {
      await removeUploadedFiles(files);
    } catch (error) {
      return next(error);
    }
    return res.status(400).json({ message: "Validation failed", errors });
  }

  req.cart = cart;
  return next();
}
