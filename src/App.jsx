import { useEffect, useRef, useState } from "react";
import {
  Navigate,
  Route,
  Routes,
  useLocation,
  useNavigate,
} from "react-router-dom";
import AdminPage from "./AdminPage.jsx";
import { fetchCurrentUser, logout } from "./authApi.js";
import {
  Card,
  DestructiveButton,
  ErrorBanner,
  FileUploadZone,
  FormFieldWrapper,
  LoadingSpinner,
  PageHeader,
  PrimaryButton,
  SecondaryButton,
  SelectDropdown,
  TextInput,
} from "./components.jsx";
import CustomerDashboard from "./CustomerDashboard.jsx";
import LoginPage from "./LoginPage.jsx";
import {
  calculateEstimatedPrice,
  getMinimumQuantity,
  getQuantityRules,
  normalizeBundleQuantity as getBundleQuantityAdjustment,
} from "./pricingLogic.js";
import RegisterPage from "./RegisterPage.jsx";
import UserMenu from "./UserMenu.jsx";

const serviceOptions = [
  "Clothing",
  "Banner",
  "Sticker",
  "Booklet",
  "Name Card",
  "Flyers / Brochures",
  "Gifts & Corporate Items",
];

const standardClothingAddOnTypes = [];
const clothingSizeOptions = [
  "XS",
  "S",
  "M",
  "L",
  "XL",
  "2XL",
  "3XL",
  "4XL",
  "5XL",
  "6XL",
  "7XL",
  "8XL",
  "9XL",
  "10XL",
];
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
const clothingGsmRanges = {
  "T-Shirt": { min: 155, max: 280 },
  Jersey: { min: 155, max: 280 },
  "Polo Shirt": { min: 155, max: 280 },
  Hoodie: { min: 180, max: 320 },
  Jacket: { min: 180, max: 320 },
  Sweatshirt: { min: 180, max: 320 },
};
const clothingAddOnTypesByType = {
  "T-Shirt": standardClothingAddOnTypes,
  "Polo Shirt": standardClothingAddOnTypes,
  Jersey: standardClothingAddOnTypes,
  Sweatshirt: standardClothingAddOnTypes,
  Hoodie: standardClothingAddOnTypes,
  Jacket: standardClothingAddOnTypes,
  Apron: [],
};
const clothingExtraSizeOptions = [
  "3XL",
  "4XL",
  "5XL",
  "6XL",
  "7XL",
  "8XL",
  "9XL",
  "10XL",
];

function getClothingAddOnTypes(clothingType) {
  return clothingAddOnTypesByType[clothingType] || [];
}

const serviceFields = {
  Clothing: [
    { name: "clothingType", label: "Clothing Type", type: "radio", options: ["T-Shirt", "Polo Shirt", "Hoodie", "Sweatshirt", "Jacket", "Jersey", "Apron"] },
    { name: "cut", label: "Cut / Sleeve", type: "select", options: ["Standard / Short Sleeve (RM0)", "Long Sleeve (+RM2/pc)", "Muslimah (+RM5/pc)"], showWhen: (current) => Boolean(current.clothingType) && current.clothingType !== "Apron" },
    { name: "printingMethod", label: "Printing Method", type: "select", options: ["Sublimation", "DTF Heat Press"] },
    { name: "material", label: "Material", type: "select", optionsFor: (current) => ({
      "T-Shirt": ["Microfiber", "Cotton"],
      "Polo Shirt": ["Microfiber", "Polo Honeycomb"],
      Hoodie: ["Baby Terry", "Fleece"],
      Sweatshirt: ["Baby Terry", "Fleece"],
      Jacket: ["Tricot", "Lycra"],
      Jersey: ["Eyelet", "Interlock", "Lycra", "RJ", "Diamond", "MF Ultra"],
      Apron: ["Polyester Cotton"],
    }[current.clothingType] || []) },
    { name: "gsm", label: "GSM", type: "text", placeholder: "Material thickness", helperTextFor: (current) => {
      const range = clothingGsmRanges[current.clothingType];
      return range ? `Allowed: ${range.min}–${range.max} GSM` : undefined;
    }, showWhen: (current) => current.clothingType !== "Apron" },
    { name: "quantity", label: "Quantity", type: "number", showWhen: (current) => current.clothingType === "Apron" },
  ],
  Banner: [
    { name: "product", label: "Product", type: "select", options: ["Banner", "Bunting", "Backdrop", "Roll-Up Banner"] },
    { name: "width", label: "Width (inches)", type: "number", step: "any", showWhen: (current) => Boolean(current.product) && current.product !== "Roll-Up Banner" },
    { name: "height", label: "Height (inches)", type: "number", step: "any", showWhen: (current) => Boolean(current.product) && current.product !== "Roll-Up Banner" },
    { name: "finishing", label: "Finishing", type: "select", options: ["Eyelets / Hole", "Rope", "Pipe"] },
    { name: "quantity", label: "Quantity", type: "number" },
  ],
  Sticker: [
    { name: "stickerType", label: "Sticker Type", type: "select", options: ["Transparent", "Waterproof", "Label Sticker", "PVC Outdoor"] },
    { name: "width", label: "Width (inches)", type: "number", step: "any", showWhen: (current) => current.stickerType === "PVC Outdoor" },
    { name: "height", label: "Height (inches)", type: "number", step: "any", showWhen: (current) => current.stickerType === "PVC Outdoor" },
    { name: "quantity", label: "Sticker Quantity", type: "number", helperText: "For standard types, each quantity is one A3+ sheet. PVC Outdoor is priced by size." },
  ],
  Booklet: [
    { name: "sizing", label: "Size", type: "select", options: ["A6", "A5", "A4", "A3"] },
    { name: "numberOfPages", label: "Number of Pages", type: "number", min: 6, helperText: "Minimum 6, including front and back cover" },
    { name: "coverMaterial", label: "Cover Material", type: "select", options: ["Hard Cover", "Soft Cover"] },
    { name: "contentMaterial", label: "Content Material", type: "select", options: ["Simili", "Art Paper"] },
    { name: "bindingOption", label: "Binding Option", type: "select", options: ["Wire-O-Ring", "Perfect Binding", "Saddle Stitch"] },
    { name: "quantity", label: "Quantity", type: "number", min: 10, helperText: "Minimum 10 booklets." },
  ],
  "Flyers / Brochures": [
    { name: "size", label: "Size", type: "select", options: ["A5", "A4", "DL"] },
    { name: "sidedness", label: "Printing", type: "select", options: ["Single Sided", "Double Sided"] },
    { name: "foldType", label: "Fold Type", type: "select", options: ["None", "Bi-Fold", "Tri-Fold", "Z-Fold"] },
    { name: "paper", label: "Paper", type: "select", options: ["128 gsm", "157 gsm", "210 gsm"] },
    { name: "quantity", label: "Quantity", type: "number", min: 50, max: 10000, helperText: "Minimum 50, maximum 10,000 pcs; pricing uses exact quantity." },
  ],
  "Gifts & Corporate Items": [
    { name: "product", label: "Product", type: "select", options: ["Mug", "Badge Keychain", "Custom Keychain", "Lanyard", "Notebook", "Pen", "Tumbler", "Calendar", "Non-Woven Bag"], optionLabels: { "Custom Keychain": "Custom Acrylic Keychain" } },
    { name: "calendarType", label: "Calendar Type", type: "select", options: ["Horse/Islamic Calendar", "Desk Calendar", "Tent Calendar"], showWhen: (current) => current.product === "Calendar" },
    { name: "calendarSize", label: "Size", type: "select", options: ["Mini", "Big"], showWhen: (current) => current.product === "Calendar" && current.calendarType === "Horse/Islamic Calendar" },
    { name: "tentCalendarSize", label: "Size", type: "static", value: "A5", showWhen: (current) => current.product === "Calendar" && current.calendarType === "Tent Calendar" },
    { name: "fixedKeychainSize", label: "Size", type: "static", value: "6 cm (fixed)", showWhen: (current) => current.product === "Badge Keychain" },
    { name: "printingMethod", label: "Printing Method", type: "select", optionsFor: (current) => ({
      Mug: ["UV DTF", "Laser Engraving", "Sublimation"],
      "Badge Keychain": ["UV Print", "Laser Engraving", "Sublimation"],
      "Custom Keychain": ["UV Print", "Laser Engraving", "Sublimation"],
      Lanyard: ["UV DTF", "Sublimation"],
      Pen: ["UV Print", "Laser Engraving"],
      Tumbler: ["UV DTF Print", "Laser Engraving"],
      "Non-Woven Bag": ["DTF Print", "Silkscreen"],
    }[current.product] || []), showWhen: (current) => Boolean(current.product) && !["Calendar", "Notebook"].includes(current.product) },
    { name: "calendarPrinting", label: "Printing Method", type: "static", value: "Digital Print", showWhen: (current) => current.product === "Calendar" && Boolean(current.calendarType) },
    { name: "notebookPrinting", label: "Printing Method", type: "static", value: "Digital Print", showWhen: (current) => current.product === "Notebook" },
    { name: "quantity", label: "Quantity", type: "number", showWhen: (current) => Boolean(current.product) },
    { name: "pageCount", label: "Page Count", type: "number", min: 1, helperText: "Default is 100 pages. Every 4 extra pages adds RM2.", showWhen: (current) => current.product === "Notebook" },
    { name: "cover", label: "Cover", type: "select", options: ["Hard Cover", "Soft Cover"], showWhen: (current) => current.product === "Notebook" },
    { name: "packaging", label: "Custom Packaging?", type: "select", options: ["Yes", "No"], showWhen: (current) => current.product === "Mug" || current.product === "Tumbler" },
    { name: "packaging", label: "Packaging", type: "select", options: ["Box packaging", "Plastic packaging"], showWhen: (current) => current.product === "Notebook" },
    { name: "packaging", label: "Packaging", type: "select", options: ["Hard box", "Paper box"], showWhen: (current) => current.product === "Pen" },
    { name: "size", label: "Size", type: "select", options: ["25x35 cm", "35x40 cm"], showWhen: (current) => current.product === "Non-Woven Bag" },
  ],
  "Name Card": [
    { name: "cardOrientation", label: "Size", type: "select", options: ["Portrait (54 x 89 mm)", "Landscape (89 x 54 mm)"] },
    { name: "paperOption", label: "Paper", type: "select", options: ["Paper Artcard 250 gsm", "Paper Artcard 310 gsm", "Linen 250 gsm", "Kraft 250 gsm"] },
    { name: "printing", label: "Printing", type: "select", options: ["Single Sided", "Double Sided"] },
    { name: "corners", label: "Corners", type: "select", options: ["Square", "Rounded"] },
    { name: "quantity", label: "Quantity", type: "number", min: 100, max: 5000, helperText: "Minimum 100, maximum 5,000 pcs; price rounds up to the next 100." },
    { name: "lamination", label: "Lamination", type: "select", options: ["Matte", "Gloss", "None"] },
  ],
};

function getClothingSizeQuantities(sizeQuantities) {
  return Object.fromEntries(
    clothingSizeOptions.map((size) => [
      size,
      Number(sizeQuantities?.[size]) > 0 ? String(Number(sizeQuantities[size])) : "",
    ]),
  );
}

function getKidsSizeQuantities(kidsSizeQuantities) {
  return Object.fromEntries(
    kidsSizeOptions.map((size) => [
      size,
      Number(kidsSizeQuantities?.[size]) > 0 ? String(Number(kidsSizeQuantities[size])) : "",
    ]),
  );
}

function getClothingTotalQuantity(sizeQuantities, kidsSizeQuantities, includeKids = true) {
  const adultTotal = !sizeQuantities ? 0 : clothingSizeOptions.reduce((total, size) => {
    const quantity = Number(sizeQuantities[size]);
    return total + (Number.isInteger(quantity) && quantity >= 0 ? quantity : 0);
  }, 0);
  const kidsTotal = !includeKids || !kidsSizeQuantities ? 0 : kidsSizeOptions.reduce((total, size) => {
    const quantity = Number(kidsSizeQuantities[size]);
    return total + (Number.isInteger(quantity) && quantity >= 0 ? quantity : 0);
  }, 0);
  return adultTotal + kidsTotal;
}

const customerFieldNames = [
  "name",
  "company",
  "phoneNumber",
  "deliveryMethod",
  "deliveryAddress",
  "busTerminal",
  "remark",
];
const legacyNameCardPaper = {
  "Paper Artcard 250 gsm": "Art Card",
  "Paper Artcard 310 gsm": "310 gsm",
  "Linen 250 gsm": "Linen",
  "Kraft 250 gsm": "Kraft",
};
const legacyGiftProducts = {
  "Badge Keychain": "Keychain",
  "Custom Keychain": "Keychain",
};
const legacyGiftPrintingMethods = {
  "UV DTF": "UV Print",
  "UV DTF Print": "UV Print",
  "DTF Print": "UV Print",
  "Digital Print": "UV Print",
};

function toApiItemDetails(serviceType, details) {
  const itemDetails = { ...details };

  if (serviceType === "Clothing") {
    if (itemDetails.clothingType === "Apron") {
      delete itemDetails.gsm;
      delete itemDetails.cut;
      delete itemDetails.sizeQuantities;
      delete itemDetails.kidsSizeQuantities;
      delete itemDetails.includeKids;
      delete itemDetails.hasCollar;
      delete itemDetails.addOns;
    } else {
      itemDetails.quantity = getClothingTotalQuantity(
        itemDetails.sizeQuantities,
        itemDetails.includeKids ? itemDetails.kidsSizeQuantities : undefined,
        itemDetails.includeKids,
      );
      if (!itemDetails.includeKids) delete itemDetails.kidsSizeQuantities;
      delete itemDetails.addOns;
    }
    for (const field of ["kidsSize", "collar", "extraSize", "muslimah", "longSleeve"]) {
      delete itemDetails[field];
    }
  }

  if (serviceType === "Banner") {
    itemDetails.bannerSize =
      details.width && details.height
        ? `${details.width} x ${details.height} inches`
        : "Not applicable";
  }

  if (serviceType === "Name Card") {
    itemDetails.size = "Standard";
    itemDetails.paper = legacyNameCardPaper[details.paperOption];
  }

  if (serviceType === "Gifts & Corporate Items") {
    itemDetails.productOption = details.product;
    itemDetails.product = legacyGiftProducts[details.product] || details.product;
    const printingOption =
      details.product === "Notebook"
        ? "Digital Print"
        : details.printingMethod || "Digital Print";
    itemDetails.printingOption = printingOption;
    itemDetails.printingMethod =
      legacyGiftPrintingMethods[printingOption] || printingOption;

    if (details.product === "Notebook") {
      itemDetails.packagingOption = details.packaging;
      itemDetails.packaging =
        details.packaging === "Box packaging" ? "Yes" : "No";
    } else if (details.product === "Pen") {
      itemDetails.packagingOption = details.packaging;
      itemDetails.packaging = "Yes";
    } else if (!["Mug", "Tumbler"].includes(details.product)) {
      itemDetails.packaging = "No";
    }
  }

  return itemDetails;
}

async function submitQuotationRequest(formData) {
  let response;
  try {
    // Do not set Content-Type: the browser adds the multipart boundary itself.
    response = await fetch("/api/quotations", { method: "POST", body: formData });
  } catch {
    throw new Error("Could not reach the server. Please check your connection and try again.");
  }

  if (!response.ok) {
    const result = await response.json().catch(() => null);
    throw new Error(
      result?.message || "Could not submit your quotation request. Please try again.",
    );
  }
}

function App() {
  const navigate = useNavigate();
  const location = useLocation();
  // Ignore capitals and a final slash, the same way the routes below do.
  const pathname = location.pathname.toLowerCase().replace(/\/+$/, "") || "/";
  // undefined while we check who is logged in, null when nobody is.
  const [user, setUser] = useState(undefined);
  const isAuthPage = pathname === "/login" || pathname === "/register";
  const isAdminPath = pathname === "/admin" || pathname.startsWith("/admin/");

  useEffect(() => {
    // Keep a newer login if it finishes before this first check does.
    const keepNewer = (found) =>
      setUser((current) => (current === undefined ? found : current));
    fetchCurrentUser().then(keepNewer).catch(() => keepNewer(null));
  }, []);

  // Send people to the right page for their account.
  useEffect(() => {
    if (user === undefined) return;
    let target;
    let targetState;
    if (isAuthPage && user) {
      const returnTo = location.state?.from;
      target =
        user.role === "admin"
          ? "/admin"
          : returnTo?.pathname
            ? `${returnTo.pathname}${returnTo.search || ""}${returnTo.hash || ""}`
            : "/";
      targetState = user.role === "admin" ? undefined : returnTo?.state;
    } else if (isAdminPath && user?.role !== "admin") {
      target = user ? "/" : "/login";
    }
    if (target) navigate(target, { replace: true, state: targetState });
  }, [user, isAuthPage, isAdminPath, location.state, navigate]);

  async function handleLogout() {
    await logout();
    setUser(null);
    navigate("/login");
  }

  const userMenu = (
    <UserMenu
      user={user}
      onNavigate={navigate}
      onLogout={handleLogout}
      showAdminLink={!isAdminPath}
    />
  );
  const authProps = { onLogin: setUser, onNavigate: navigate };

  return (
    <Routes>
      <Route path="/" element={<CustomerDashboard user={user} userMenu={userMenu} />} />
      <Route path="/dashboard/*" element={<CustomerDashboard user={user} userMenu={userMenu} />} />
      <Route
        path="/request-quotation"
        element={
          user === undefined ? (
            <PageLoading />
          ) : !user ? (
            <Navigate to="/login" replace state={{ from: location }} />
          ) : user.role === "admin" ? (
            <Navigate to="/admin" replace />
          ) : (
            <QuotationRequestPage
              userMenu={userMenu}
              onSubmitSuccess={() =>
                navigate("/quotation-success", { replace: true })
              }
            />
          )
        }
      />
      <Route path="/quotation-success" element={<SuccessPage userMenu={userMenu} />} />
      <Route path="/login" element={user ? <PageLoading /> : <LoginPage {...authProps} />} />
      <Route path="/register" element={user ? <PageLoading /> : <RegisterPage {...authProps} />} />
      <Route
        path="/admin/*"
        element={
          user?.role === "admin" ? (
            <AdminPage user={user} userMenu={userMenu} pathname={pathname} onNavigate={navigate} />
          ) : (
            <PageLoading />
          )
        }
      />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

function PageLoading() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-background text-primary">
      <LoadingSpinner />
    </main>
  );
}

function QuotationRequestPage({ onSubmitSuccess, userMenu }) {
  const navigate = useNavigate();
  const location = useLocation();
  const draft = location.state?.quotationDraft;
  const requestedService = draft?.serviceType || location.state?.serviceType;
  const [serviceType, setServiceType] = useState(
    serviceOptions.includes(requestedService) ? requestedService : "",
  );
  const [details, setDetails] = useState(draft?.details || {});
  const [artworkFiles, setArtworkFiles] = useState(draft?.artworkFiles || []);
  const [cart, setCart] = useState(draft?.cart || []);
  const [customerDetails, setCustomerDetails] = useState({
    name: "",
    company: "",
    phoneNumber: "",
    deliveryMethod: "",
    deliveryAddress: "",
    busTerminal: "",
    remark: "",
    ...draft?.customerDetails,
  });
  const [customerTouched, setCustomerTouched] = useState(draft?.customerTouched || {});
  const [errors, setErrors] = useState(draft?.errors || {});
  const [quantityNotice, setQuantityNotice] = useState("");
  const [showFormError, setShowFormError] = useState(draft?.showFormError || false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState(draft?.submitError || "");
  const fileInputRef = useRef(null);
  const fields = serviceFields[serviceType] || [];
  const visibleFields = fields.filter(
    (field) => !field.showWhen || field.showWhen(details),
  );
  const currentEstimate = calculateEstimatedPrice(serviceType, details);
  const cart_total = cart.reduce((total, item) => {
    const price = item.details.estimated_price;
    return Number.isFinite(price)
      ? Math.round((total + price + Number.EPSILON) * 100) / 100
      : total;
  }, 0);
  const hasPricedCartItems = cart.some((item) =>
    Number.isFinite(item.details.estimated_price),
  );
  const hasUnpricedCartItems = cart.some(
    (item) => !Number.isFinite(item.details.estimated_price),
  );
  const hasAnyEstimate = hasPricedCartItems || currentEstimate !== null;
  const estimatedTotal = cart_total + (currentEstimate ?? 0);

  function returnToDashboard() {
    const quotationDraft = {
      serviceType,
      details,
      artworkFiles,
      cart,
      customerDetails,
      customerTouched,
      errors,
      showFormError,
      submitError,
    };
    const customerId = new URLSearchParams(location.search).get("customer_id");
    const path = customerId
      ? `/?customer_id=${encodeURIComponent(customerId)}`
      : "/";
    navigate(path, { state: { quotationDraft } });
  }

  function updateField(event) {
    const { name } = event.target;
    const value =
      event.target.type === "checkbox"
        ? event.target.checked
        : event.target.value;
    if (serviceType === "Gifts & Corporate Items" && name === "product") {
      setDetails({
        product: value,
        ...(value === "Notebook" ? { pageCount: "100" } : {}),
      });
      setErrors({});
      setQuantityNotice("");
      return;
    }

    if (serviceType === "Gifts & Corporate Items" && name === "calendarType") {
      setDetails((current) => ({
        ...current,
        calendarType: value,
        calendarSize: undefined,
      }));
      setErrors((current) => ({
        ...current,
        calendarType: undefined,
        calendarSize: undefined,
      }));
      return;
    }

    setDetails((current) => ({ ...current, [name]: value }));
    setErrors((current) => ({
      ...current,
      [name]: undefined,
      ...(name === "quantity" ? { addOns: undefined } : {}),
    }));
    if (name === "quantity") setQuantityNotice("");
  }

  function updateClothingAddOns(addOns) {
    setDetails((current) => ({ ...current, addOns }));
    setErrors((current) => {
      const next = { ...current, addOns: undefined };
      Object.keys(next).forEach((key) => {
        if (key.startsWith("addOns.")) delete next[key];
      });
      return next;
    });
  }

  function updateClothingSizeQuantity(size, value) {
    setDetails((current) => {
      const sizeQuantities = getClothingSizeQuantities(current.sizeQuantities);
      sizeQuantities[size] = value;
      return {
        ...current,
        sizeQuantities,
        quantity: getClothingTotalQuantity(sizeQuantities, current.kidsSizeQuantities, current.includeKids),
      };
    });
    setErrors((current) => ({
      ...current,
      sizeQuantities: undefined,
      quantity: undefined,
    }));
  }

  function updateKidsSizeQuantity(size, value) {
    setDetails((current) => {
      const kidsSizeQuantities = getKidsSizeQuantities(current.kidsSizeQuantities);
      kidsSizeQuantities[size] = value;
      return {
        ...current,
        kidsSizeQuantities,
        quantity: getClothingTotalQuantity(current.sizeQuantities, kidsSizeQuantities, current.includeKids),
      };
    });
    setErrors((current) => ({
      ...current,
      kidsSizeQuantities: undefined,
      quantity: undefined,
    }));
  }

  function normalizeBundleQuantity() {
    const adjustment = getBundleQuantityAdjustment(serviceType, details.quantity);
    if (adjustment) {
      setDetails((current) => ({
        ...current,
        quantity: String(adjustment.quantity),
      }));
      setErrors((current) => ({ ...current, quantity: undefined }));
      setQuantityNotice(adjustment.notice);
    } else {
      setQuantityNotice("");
    }
  }

  function adjustQuantity(amount) {
    const quantity = Number(details.quantity);
    const { minimum, maximum, bundleSize } = getQuantityRules(serviceType, details);
    const currentQuantity =
      Number.isInteger(quantity) && quantity >= minimum
        ? quantity
        : amount > 0
          ? minimum - bundleSize
          : minimum;
    const nextQuantity = Math.max(minimum, currentQuantity + amount * bundleSize);
    setDetails((current) => ({
      ...current,
      quantity: String(maximum === null ? nextQuantity : Math.min(maximum, nextQuantity)),
    }));
    setErrors((current) => ({ ...current, quantity: undefined }));
    setQuantityNotice("");
  }

  function updateService(event) {
    setServiceType(event.target.value);
    setDetails({});
    setArtworkFiles([]);
    setErrors({});
    setQuantityNotice("");
    setShowFormError(false);
  }

  function updateClothingType(option) {
    setDetails((current) => ({
      ...current,
      clothingType: option,
      material: undefined,
      gsm: option === "Apron" ? undefined : current.gsm,
      cut: option === "Apron" ? undefined : current.cut,
      quantity: option === "Apron" ? current.quantity : undefined,
      sizeQuantities: option === "Apron" ? undefined : getClothingSizeQuantities(current.sizeQuantities),
      kidsSizeQuantities: option === "Apron" ? undefined : getKidsSizeQuantities(current.kidsSizeQuantities),
      includeKids: option === "Apron" ? undefined : false,
      hasCollar: option === "Apron" ? undefined : false,
    }));
    setErrors((current) => {
      const next = {
        ...current,
        clothingType: undefined,
        material: undefined,
        gsm: undefined,
        addOns: undefined,
      };
      Object.keys(next).forEach((key) => {
        if (key.startsWith("addOns.")) delete next[key];
      });
      return next;
    });
  }

  function validateCustomerDetails(values) {
    const nextErrors = {};
    if (!values.name.trim()) {
      nextErrors.name = "Name is required";
    } else if (!/^[\p{L} ]+$/u.test(values.name.trim())) {
      nextErrors.name = "Use letters and spaces only";
    }

    if (!/^\d{10,12}$/.test(values.phoneNumber)) {
      nextErrors.phoneNumber = "Enter a phone number with 10 to 12 digits";
    }

    if (!["Pickup", "Bus", "Courier"].includes(values.deliveryMethod)) {
      nextErrors.deliveryMethod = "Choose a delivery method";
    }

    if (
      values.deliveryMethod === "Courier" &&
      (typeof values.deliveryAddress !== "string" ||
        !values.deliveryAddress.trim())
    ) {
      nextErrors.deliveryAddress = "Delivery address is required";
    }
    if (
      values.deliveryMethod === "Bus" &&
      (typeof values.busTerminal !== "string" || !values.busTerminal.trim())
    ) {
      nextErrors.busTerminal = "Bus terminal is required";
    }
    return nextErrors;
  }

  const customerErrors = validateCustomerDetails(customerDetails);
  const customerDetailsValid = Object.keys(customerErrors).length === 0;

  function updateCustomerField(event) {
    const { name, value } = event.target;
    setCustomerDetails((current) => ({ ...current, [name]: value }));
  }

  function validateItem() {
    const nextErrors = {};
    for (const field of visibleFields) {
      if (field.type === "static") continue;
      const value = details[field.name];
      if (field.type === "checkbox") continue;
      if (field.optional && (value === undefined || String(value).trim() === "")) {
        continue;
      }
      if (field.type === "radio") {
        if (!value) {
          nextErrors[field.name] = "Select an option";
        }
      } else if (value === undefined || String(value).trim() === "") {
        nextErrors[field.name] = "This field is required";
      } else if (
        serviceType === "Clothing" &&
        field.type === "select" &&
        !(field.optionsFor ? field.optionsFor(details) : field.options).includes(value)
      ) {
        nextErrors[field.name] = "Select a valid option";
      } else if (
        field.type === "number" &&
        (!Number.isFinite(Number(value)) || Number(value) <= 0)
      ) {
        nextErrors[field.name] = "Enter a number greater than 0";
      } else if (
        field.type === "number" &&
        ["quantity", "numberOfPages", "pageCount"].includes(field.name) &&
        !Number.isInteger(Number(value))
      ) {
        nextErrors[field.name] = "Enter a whole number";
      } else if (
        field.type === "number" &&
        Number(value) <
          (field.name === "quantity"
            ? getMinimumQuantity(serviceType, details)
            : field.min || (field.step === "any" ? 0.01 : 1))
      ) {
        const minimum =
          field.name === "quantity"
            ? getMinimumQuantity(serviceType, details)
            : field.min || (field.step === "any" ? 0.01 : 1);
        nextErrors[field.name] = `Enter a value of at least ${minimum}`;
      } else if (
        field.type === "number" &&
        field.name === "quantity" &&
        field.max &&
        Number(value) > field.max
      ) {
        nextErrors[field.name] = `Enter a value no greater than ${field.max}`;
      }
    }
    if (serviceType === "Clothing") {
      if (
        details.clothingType !== "Apron" &&
        (getClothingTotalQuantity(details.sizeQuantities, details.kidsSizeQuantities, details.includeKids) < 1)
      ) {
        nextErrors.sizeQuantities = "Enter at least one size quantity.";
      }
      if (details.clothingType !== "Apron") {
        if (typeof details.includeKids !== "boolean") {
          nextErrors.includeKids = "Choose whether to include Kids sizes.";
        }
        if (typeof details.hasCollar !== "boolean") {
          nextErrors.hasCollar = "Choose whether to add a Collar.";
        }
        if (![
          "Standard / Short Sleeve (RM0)",
          "Long Sleeve (+RM2/pc)",
          "Muslimah (+RM5/pc)",
        ].includes(details.cut)) {
          nextErrors.cut = "Select a cut / sleeve option.";
        }
        const gsmRange = clothingGsmRanges[details.clothingType];
        if (gsmRange) {
          const gsmValue = String(details.gsm ?? "").trim();
          const gsm = Number(gsmValue);
          if (!gsmValue) {
            nextErrors.gsm = "GSM is required.";
          } else if (!Number.isFinite(gsm)) {
            nextErrors.gsm = "Enter a valid GSM number.";
          } else if (gsm < gsmRange.min || gsm > gsmRange.max) {
            nextErrors.gsm = `GSM must be between ${gsmRange.min} and ${gsmRange.max}.`;
          }
        }
        for (const size of clothingSizeOptions) {
          const value = details.sizeQuantities?.[size];
          if (
            value !== undefined &&
            String(value).trim() !== "" &&
            (!Number.isInteger(Number(value)) || Number(value) < 0)
          ) {
            nextErrors[`sizeQuantities.${size}`] = "Enter a whole number of 0 or more.";
          }
        }
        for (const size of kidsSizeOptions) {
          const value = details.kidsSizeQuantities?.[size];
          if (details.includeKids === false && Number(value) > 0) {
            nextErrors.kidsSizeQuantities = "Kids quantities are not allowed when Kids sizes are disabled.";
          }
          if (
            value !== undefined &&
            String(value).trim() !== "" &&
            (!Number.isInteger(Number(value)) || Number(value) < 0)
          ) {
            nextErrors[`kidsSizeQuantities.${size}`] = "Enter a whole number of 0 or more.";
          }
        }
      }
    }
    if (!artworkFiles.some((entry) => !entry.error)) {
      nextErrors.artwork = "Upload an artwork file for this item";
    }
    return nextErrors;
  }

  function handleAddItem() {
    const nextErrors = validateItem();
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      setShowFormError(true);
      return;
    }

    setCart((current) => [
      ...current,
      {
        id: window.crypto.randomUUID(),
        serviceType,
        details: {
          ...details,
          estimated_price: calculateEstimatedPrice(serviceType, details),
        },
        artwork: artworkFiles.find((entry) => !entry.error).file,
      },
    ]);
    setDetails({});
    setArtworkFiles([]);
    setErrors({});
    setShowFormError(false);
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (cart.length === 0 || submitting) return;

    setCustomerTouched(Object.fromEntries(customerFieldNames.map((name) => [name, true])));
    if (!customerDetailsValid) return;

    const formData = new FormData();
    formData.append(
      "cart",
      JSON.stringify(
        cart.map(({ serviceType: type, details: itemDetails }) => ({
          service_type: type,
          item_details: toApiItemDetails(type, itemDetails),
          quantity: itemDetails.quantity ? Number(itemDetails.quantity) : null,
        })),
      ),
    );
    cart.forEach((item) => formData.append("artwork", item.artwork));
    formData.append("name", customerDetails.name.trim());
    formData.append("company", customerDetails.company.trim());
    formData.append("phoneNumber", customerDetails.phoneNumber);
    formData.append("deliveryMethod", customerDetails.deliveryMethod);
    formData.append(
      "deliveryAddress",
      customerDetails.deliveryMethod === "Courier"
        ? customerDetails.deliveryAddress.trim()
        : "",
    );
    formData.append(
      "busTerminal",
      customerDetails.deliveryMethod === "Bus"
        ? customerDetails.busTerminal.trim()
        : "",
    );
    const customerId = new URLSearchParams(location.search).get("customer_id");
    if (customerId) formData.append("customerId", customerId);
    formData.append("remark", customerDetails.remark.trim());

    setSubmitting(true);
    setSubmitError("");
    try {
      await submitQuotationRequest(formData);
      onSubmitSuccess();
    } catch (error) {
      setSubmitError(error.message);
      setSubmitting(false);
    }
  }

  return (
    <main className="min-h-screen bg-background px-4 pb-40 pt-3 text-text-primary sm:px-6 sm:pt-6 xl:pb-10">
      <div className="mx-auto w-full max-w-[720px]">
        <PageHeader onBack={returnToDashboard} userMenu={userMenu} />

        <div className="pb-6 pt-7 sm:pt-9">
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
            Request a Quotation
          </h1>
          <p className="mt-2 text-sm leading-6 text-text-secondary">
            Add each product and its artwork to your quotation request.
          </p>
        </div>

        <form onSubmit={handleSubmit} noValidate>
          <Card className="space-y-5 p-4 sm:p-7">
            {showFormError && Object.keys(errors).length > 0 && (
              <ErrorBanner
                message="Please complete the required item details and upload its artwork."
                onDismiss={() => setShowFormError(false)}
              />
            )}

            <SelectDropdown
              label="Type of Service"
              name="serviceType"
              required
              value={serviceType}
              onChange={updateService}
              options={[
                { value: "", label: "Select a service", disabled: true },
                ...serviceOptions.map((option) => ({ value: option, label: option })),
              ]}
            />

            {fields.length > 0 && (
              <>
                <div className="grid gap-5 sm:grid-cols-2">
                  {visibleFields.map((field) =>
                    field.type === "radio" ? (
                      <fieldset key={field.name} className="sm:col-span-2">
                        <legend className="mb-2 text-sm font-medium">
                          {field.label}<span className="ml-1 text-primary" aria-hidden="true">*</span>
                        </legend>
                        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                          {field.options.map((option) => (
                            <label
                              key={option}
                              className="flex min-h-11 items-center gap-2 rounded-lg border border-border px-3 py-2 text-sm"
                            >
                              <input
                                type="radio"
                                name={field.name}
                                value={option}
                                checked={details[field.name] === option}
                                onChange={() => updateClothingType(option)}
                                className="size-4 accent-primary"
                              />
                              {option}
                            </label>
                          ))}
                        </div>
                        {errors[field.name] && (
                          <p role="alert" className="mt-1.5 text-sm text-danger">{errors[field.name]}</p>
                        )}
                      </fieldset>
                    ) : field.type === "checkbox" ? (
                      <div key={field.name} className="flex flex-col gap-1.5">
                        <label className="flex min-h-11 items-center gap-2 rounded-lg border border-border px-3 py-2 text-sm">
                          <input
                            type="checkbox"
                            name={field.name}
                            checked={Boolean(details[field.name])}
                            onChange={updateField}
                            className="size-4 accent-primary"
                          />
                          {field.label}
                        </label>
                        {field.helperText && (
                          <p className="text-xs leading-5 text-text-muted">{field.helperText}</p>
                        )}
                      </div>
                    ) : field.type === "select" ? (
                      <SelectDropdown
                        key={field.name}
                        label={field.label}
                        name={field.name}
                        required={!field.optional}
                        helperText={field.helperText}
                        value={details[field.name] || ""}
                        onChange={updateField}
                        error={errors[field.name]}
                        options={[
                          { value: "", label: `Select ${field.label.toLowerCase()}`, disabled: true },
                          ...(field.optionsFor ? field.optionsFor(details) : field.options).map((option) => ({
                            value: option,
                            label: field.optionLabels?.[option] || option,
                          })),
                        ]}
                      />
                    ) : field.type === "static" ? (
                      <div key={field.name} className="flex flex-col gap-1.5">
                        <p className="text-sm font-medium text-text-primary">{field.label}</p>
                        <p className="min-h-11 rounded-lg border border-border bg-neutral-900 px-3 py-2.5 text-sm text-text-secondary">
                          {field.value}
                        </p>
                      </div>
                    ) : field.name === "quantity" ? (
                      <FormFieldWrapper
                        key={field.name}
                        label={field.label}
                        required
                        error={errors[field.name]}
                        helperText={field.helperText}
                        htmlFor="service-quantity"
                      >
                        <div className="grid grid-cols-[44px_minmax(0,1fr)_44px] gap-2">
                          <SecondaryButton
                            type="button"
                            aria-label="Decrease quantity"
                            onClick={() => adjustQuantity(-1)}
                            disabled={
                              !Number.isInteger(Number(details.quantity)) ||
                              Number(details.quantity) <= getMinimumQuantity(serviceType, details)
                            }
                            className="px-0"
                          >
                            -
                          </SecondaryButton>
                          <input
                            id="service-quantity"
                            name={field.name}
                            type="number"
                            min={getMinimumQuantity(serviceType, details)}
                            max={field.max}
                            inputMode="numeric"
                            required
                            value={details[field.name] || ""}
                            onChange={updateField}
                            onBlur={normalizeBundleQuantity}
                            aria-invalid={Boolean(errors[field.name])}
                            aria-describedby={errors[field.name] || field.helperText ? "service-quantity-description" : undefined}
                            className={`min-h-11 w-full rounded-lg border bg-neutral-900 px-3 py-2.5 text-center text-sm text-text-primary outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/20 ${
                              errors[field.name] ? "border-danger" : "border-border"
                            }`}
                          />
                          <SecondaryButton
                            type="button"
                            aria-label="Increase quantity"
                            onClick={() => adjustQuantity(1)}
                            disabled={
                              field.max !== undefined &&
                              Number(details.quantity) >= field.max
                            }
                            className="px-0"
                          >
                            +
                          </SecondaryButton>
                        </div>
                        {quantityNotice && (
                          <p role="status" className="text-xs leading-5 text-warning">
                            {quantityNotice}
                          </p>
                        )}
                        {serviceType === "Clothing" && currentEstimate !== null && (
                          <p role="status" className="text-sm font-medium text-primary">
                            Estimated total: {formatCurrency(currentEstimate)}
                          </p>
                        )}
                      </FormFieldWrapper>
                    ) : (
                      <TextInput
                        key={field.name}
                        label={field.label}
                        name={field.name}
                        type={field.type}
                        min={
                          field.type === "number"
                            ? field.min || (field.step === "any" ? "0.01" : "1")
                            : undefined
                        }
                        max={field.max}
                        step={field.step}
                        inputMode={
                          field.type === "number"
                            ? field.step === "any"
                              ? "decimal"
                              : "numeric"
                            : undefined
                        }
                        required
                        placeholder={field.placeholder}
                        helperText={field.helperTextFor ? field.helperTextFor(details) : field.helperText}
                        value={details[field.name] || ""}
                        onChange={updateField}
                        error={errors[field.name]}
                      />
                    ),
                  )}
                </div>

                {serviceType === "Clothing" && details.clothingType !== "Apron" && (
                  <section className="space-y-2 rounded-xl border border-primary/30 bg-neutral-900/50 p-3 sm:col-span-2">
                    <div className="flex items-center justify-between gap-3">
                      <h2 className="text-sm font-semibold">Size Quantities</h2>
                      <p className="text-sm font-medium text-primary">
                        Total Quantity: {getClothingTotalQuantity(details.sizeQuantities, details.kidsSizeQuantities, details.includeKids)}
                      </p>
                    </div>
                    {errors.sizeQuantities && (
                      <p role="alert" className="text-sm text-danger">{errors.sizeQuantities}</p>
                    )}
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-5">
                      {clothingSizeOptions.map((size) => (
                        <label
                          key={size}
                          className="flex min-h-11 items-center justify-between gap-1 rounded-lg border border-border bg-surface px-1.5 py-1 text-xs"
                        >
                          <span className="flex min-w-0 flex-col leading-tight">
                            <span>{size}</span>
                            {clothingExtraSizeRates[size] !== undefined && (
                              <span className="text-[9px] text-text-muted">
                                +RM{clothingExtraSizeRates[size]}
                              </span>
                            )}
                          </span>
                          <input
                            type="number"
                            min="0"
                            inputMode="numeric"
                            aria-label={`${size} quantity`}
                            value={details.sizeQuantities?.[size] ?? ""}
                            onChange={(event) => updateClothingSizeQuantity(size, event.target.value)}
                            aria-invalid={Boolean(errors[`sizeQuantities.${size}`])}
                            className={`min-h-11 w-14 shrink-0 rounded-lg border bg-neutral-900 px-1 py-1 text-center text-xs text-text-primary outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/20 ${
                              errors[`sizeQuantities.${size}`] ? "border-danger" : "border-border"
                            }`}
                          />
                        </label>
                      ))}
                    </div>
                    {serviceType === "Clothing" && currentEstimate !== null && (
                      <p role="status" className="text-sm font-medium text-primary">
                        Estimated total: {formatCurrency(currentEstimate)}
                      </p>
                    )}
                  </section>
                )}

                {serviceType === "Clothing" && details.clothingType !== "Apron" && (
                  <section className="space-y-2 rounded-xl border border-primary/30 bg-neutral-900/50 p-3 sm:col-span-2">
                    <div className="flex flex-wrap items-center gap-4">
                      <label className="flex min-h-11 items-center gap-2 text-sm font-medium">
                        <input
                          type="checkbox"
                          checked={Boolean(details.includeKids)}
                          onChange={(event) => setDetails((current) => ({
                            ...current,
                            includeKids: event.target.checked,
                            kidsSizeQuantities: event.target.checked
                              ? getKidsSizeQuantities(current.kidsSizeQuantities)
                              : Object.fromEntries(kidsSizeOptions.map((size) => [size, ""])),
                            quantity: getClothingTotalQuantity(
                              current.sizeQuantities,
                              event.target.checked ? current.kidsSizeQuantities : undefined,
                              event.target.checked,
                            ),
                          }))}
                          className="size-4 accent-primary"
                        />
                        Include Kids Sizes? (-RM2/pc)
                      </label>
                      <label className="flex min-h-11 items-center gap-2 text-sm font-medium">
                        <input
                          type="checkbox"
                          checked={Boolean(details.hasCollar)}
                          onChange={(event) => setDetails((current) => ({
                            ...current,
                            hasCollar: event.target.checked,
                          }))}
                          className="size-4 accent-primary"
                        />
                        Add Collar? (+RM2 per piece)
                      </label>
                    </div>
                    {details.includeKids && (
                    <>
                    <h2 className="text-sm font-semibold">Kids Size Quantities</h2>
                    {errors.kidsSizeQuantities && (
                      <p role="alert" className="text-sm text-danger">{errors.kidsSizeQuantities}</p>
                    )}
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-4">
                      {kidsSizeOptions.map((size) => (
                        <label
                          key={size}
                          className="flex min-h-11 items-center justify-between gap-1 rounded-lg border border-border bg-surface px-1.5 py-1 text-xs"
                        >
                          <span className="flex min-w-0 flex-col leading-tight">
                            <span>{size}</span>
                            <span className="text-[9px] text-text-muted">-RM2/pc</span>
                          </span>
                          <input
                            type="number"
                            min="0"
                            inputMode="numeric"
                            aria-label={`${size} quantity`}
                            value={details.kidsSizeQuantities?.[size] ?? ""}
                            onChange={(event) => updateKidsSizeQuantity(size, event.target.value)}
                            aria-invalid={Boolean(errors[`kidsSizeQuantities.${size}`])}
                            className={`min-h-11 w-14 shrink-0 rounded-lg border bg-neutral-900 px-1 py-1 text-center text-xs text-text-primary outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/20 ${
                              errors[`kidsSizeQuantities.${size}`] ? "border-danger" : "border-border"
                            }`}
                          />
                        </label>
                      ))}
                    </div>
                    </>
                    )}
                  </section>
                )}

                <section aria-labelledby="artwork-heading">
                  <h2 id="artwork-heading" className="mb-2 text-sm font-medium">
                    Artwork<span className="ml-1 text-primary" aria-hidden="true">*</span>
                  </h2>
                  <FileUploadZone
                    inputRef={fileInputRef}
                    multiple={false}
                    onFilesSelected={setArtworkFiles}
                  />
                  {artworkFiles.filter((entry) => !entry.error).map((entry) => (
                    <div key={entry.id} className="mt-2 flex min-h-11 items-center justify-between gap-3 rounded-lg border border-border px-3 py-2 text-sm">
                      <span className="truncate">{entry.file.name}</span>
                      <DestructiveButton
                        type="button"
                        onClick={() => setArtworkFiles([])}
                        className="shrink-0"
                      >
                        Remove
                      </DestructiveButton>
                    </div>
                  ))}
                  {artworkFiles.filter((entry) => entry.error).map((entry) => (
                    <p key={entry.id} role="alert" className="mt-2 text-sm text-danger">
                      {entry.error}
                    </p>
                  ))}
                  {errors.artwork && <p role="alert" className="mt-1.5 text-sm text-danger">{errors.artwork}</p>}
                </section>

                <PrimaryButton type="button" onClick={handleAddItem} className="w-full">
                  + Add Item to Quote Request
                </PrimaryButton>
              </>
            )}
          </Card>

          <section className="mt-7" aria-labelledby="cart-heading">
            <div className="mb-3 flex items-center justify-between">
              <h2 id="cart-heading" className="text-lg font-semibold">Quote Request Items</h2>
              <span className="text-sm text-text-secondary">{cart.length} {cart.length === 1 ? "item" : "items"}</span>
            </div>
            {cart.length === 0 ? (
              <Card className="px-4 py-8 text-center text-sm text-text-muted">
                Your quote request is empty. Add a product above to get started.
              </Card>
            ) : (
              <div className="space-y-3">
                {cart.map((item, index) => (
                  <Card key={item.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0">
                      <h3 className="font-semibold">{index + 1}. {item.serviceType}</h3>
                      <dl className="mt-2 grid gap-x-4 gap-y-1 text-sm text-text-secondary sm:grid-cols-2">
                        {Object.entries(item.details)
                          .filter(([name, value]) =>
                            name !== "estimated_price" &&
                            name !== "addOns" &&
                            (item.serviceType !== "Clothing" ||
                              (value !== undefined && value !== "" && value !== false))
                          )
                          .map(([name, value]) => (
                          <div key={name} className="flex gap-1">
                            <dt className="capitalize">{name.replace(/([A-Z])/g, " $1")}:</dt>
                            <dd>{Array.isArray(value) ? value.join(", ") : item.serviceType === "Clothing" && typeof value === "boolean" ? "Yes" : value}</dd>
                          </div>
                          ))}
                        {item.serviceType === "Clothing" &&
                          (item.details.addOns || []).map((addOn, addOnIndex) => (
                            <div key={`${addOn.type}-${addOnIndex}`} className="flex gap-1">
                              <dt>Add-On:</dt>
                              <dd>
                                {addOn.type}
                                {addOn.size ? ` (${addOn.size})` : ""} - {addOn.quantity} pcs
                              </dd>
                            </div>
                          ))}
                        <div className="flex gap-1"><dt>Artwork:</dt><dd className="truncate">{item.artwork.name}</dd></div>
                        <div className="flex gap-1">
                          <dt>Estimate:</dt>
                          <dd>{Number.isFinite(item.details.estimated_price)
                            ? formatCurrency(item.details.estimated_price)
                            : "Price on request"}</dd>
                        </div>
                      </dl>
                    </div>
                    <DestructiveButton
                      type="button"
                      onClick={() => setCart((current) => current.filter((entry) => entry.id !== item.id))}
                      className="shrink-0"
                    >
                      Remove
                    </DestructiveButton>
                  </Card>
                ))}
              </div>
            )}
          </section>

          <section className="mt-7" aria-labelledby="customer-details-heading">
            <h2 id="customer-details-heading" className="mb-3 text-lg font-semibold">
              Customer Details
            </h2>
            <Card className="grid gap-5 p-4 sm:grid-cols-2 sm:p-6">
              <TextInput
                label="Name"
                name="name"
                required
                autoComplete="name"
                placeholder="Your name"
                value={customerDetails.name}
                onChange={updateCustomerField}
                onBlur={() => setCustomerTouched((current) => ({ ...current, name: true }))}
                error={customerTouched.name ? customerErrors.name : undefined}
              />
              <TextInput
                label="Company"
                name="company"
                autoComplete="organization"
                placeholder="Company name (optional)"
                value={customerDetails.company}
                onChange={updateCustomerField}
              />
              <TextInput
                label="Phone Number"
                name="phoneNumber"
                type="tel"
                inputMode="numeric"
                autoComplete="tel"
                required
                placeholder="10 to 12 digits"
                value={customerDetails.phoneNumber}
                onChange={updateCustomerField}
                onBlur={() => setCustomerTouched((current) => ({ ...current, phoneNumber: true }))}
                error={customerTouched.phoneNumber ? customerErrors.phoneNumber : undefined}
              />
              <fieldset
                className="sm:col-span-2"
                aria-describedby={
                  customerTouched.deliveryMethod &&
                  customerErrors.deliveryMethod
                    ? "delivery-method-description"
                    : undefined
                }
                aria-invalid={Boolean(
                  customerTouched.deliveryMethod &&
                    customerErrors.deliveryMethod,
                )}
              >
                <legend className="mb-2 text-sm font-medium">
                  Delivery Method
                  <span className="ml-1 text-primary" aria-hidden="true">
                    *
                  </span>
                </legend>
                <div className="grid gap-2 sm:grid-cols-3">
                  {["Pickup", "Bus", "Courier"].map((method) => (
                    <label
                      key={method}
                      className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border border-border bg-neutral-900 px-3 py-2 text-sm hover:border-primary/60"
                    >
                      <input
                        type="radio"
                        name="deliveryMethod"
                        value={method}
                        required
                        checked={customerDetails.deliveryMethod === method}
                        onChange={updateCustomerField}
                        onBlur={() =>
                          setCustomerTouched((current) => ({
                            ...current,
                            deliveryMethod: true,
                          }))
                        }
                        className="size-4 accent-primary"
                      />
                      {method}
                    </label>
                  ))}
                </div>
                {customerTouched.deliveryMethod && customerErrors.deliveryMethod && (
                  <p
                    id="delivery-method-description"
                    className="mt-1.5 text-sm text-danger"
                    role="alert"
                  >
                    {customerErrors.deliveryMethod}
                  </p>
                )}
              </fieldset>
              {customerDetails.deliveryMethod === "Pickup" && (
                <div className="sm:col-span-2 rounded-xl border border-primary/30 bg-neutral-900 p-4">
                  <p className="text-sm font-medium">Pickup Address</p>
                  <p className="mt-1 text-sm text-text-secondary">
                    SW Personalize Signature, Lot 26, Jalan Pasir Hor, Kg Telaga Limau Pendek, 15150 Kota Bharu, Kelantan — Open 9am to 9pm everyday.
                  </p>
                  <p className="mt-3 text-sm font-semibold text-primary">
                    Delivery Fee: RM 0.00 (Pickup)
                  </p>
                </div>
              )}
              {customerDetails.deliveryMethod === "Bus" && (
                <div className="sm:col-span-2">
                  <TextInput
                    label="Bus Terminal"
                    name="busTerminal"
                    required
                    placeholder="Enter the bus terminal"
                    helperText="Delivery fee will be set based on location."
                    value={customerDetails.busTerminal}
                    onChange={updateCustomerField}
                    onBlur={() =>
                      setCustomerTouched((current) => ({
                        ...current,
                        busTerminal: true,
                      }))
                    }
                    error={
                      customerTouched.busTerminal
                        ? customerErrors.busTerminal
                        : undefined
                    }
                  />
                </div>
              )}
              {customerDetails.deliveryMethod === "Courier" && (
                <div className="sm:col-span-2">
                  <TextInput
                    label="Delivery Address"
                    name="deliveryAddress"
                    as="textarea"
                    autoComplete="street-address"
                    required
                    placeholder="Enter the delivery address"
                    helperText="Delivery fee will be set based on location."
                    value={customerDetails.deliveryAddress}
                    onChange={updateCustomerField}
                    onBlur={() =>
                      setCustomerTouched((current) => ({
                        ...current,
                        deliveryAddress: true,
                      }))
                    }
                    error={
                      customerTouched.deliveryAddress
                        ? customerErrors.deliveryAddress
                        : undefined
                    }
                  />
                </div>
              )}
              <TextInput
                label="Remark"
                name="remark"
                as="textarea"
                placeholder="Optional notes"
                value={customerDetails.remark}
                onChange={updateCustomerField}
                className="sm:col-span-2"
              />
            </Card>
          </section>

          {submitError && (
            <div className="mt-5">
              <ErrorBanner message={submitError} onDismiss={() => setSubmitError("")} />
            </div>
          )}

          <PrimaryButton
            type="submit"
            loading={submitting}
            disabled={cart.length === 0 || !customerDetailsValid || submitting}
            className="mt-5 w-full"
          >
            {submitting ? "Submitting..." : "Submit Quotation Request"}
          </PrimaryButton>
        </form>
      </div>
      <PriceSummary
        className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-surface/95 px-4 pb-[calc(0.75rem+env(safe-area-inset-bottom))] pt-3 shadow-2xl backdrop-blur xl:hidden"
        total={estimatedTotal}
        hasEstimate={hasAnyEstimate}
        currentEstimate={currentEstimate}
        serviceType={serviceType}
        pricingDetails={details}
        cartCount={cart.length}
        hasUnpricedCartItems={hasUnpricedCartItems}
      />
      <PriceSummary
        className="fixed left-[calc(50%+380px)] top-1/2 z-40 hidden w-64 -translate-y-1/2 xl:block"
        total={estimatedTotal}
        hasEstimate={hasAnyEstimate}
        currentEstimate={currentEstimate}
        serviceType={serviceType}
        pricingDetails={details}
        cartCount={cart.length}
        hasUnpricedCartItems={hasUnpricedCartItems}
      />
    </main>
  );
}

function formatCurrency(value) {
  return new Intl.NumberFormat("en-MY", {
    style: "currency",
    currency: "MYR",
  }).format(value);
}

function ClothingAddOnBox({
  addOns,
  totalQuantity,
  clothingType,
  errors,
  onChange,
}) {
  const [selectedType, setSelectedType] = useState("");
  const addOnQuantityError = getClothingAddOnQuantityError(
    addOns,
    totalQuantity,
  );
  const quantityLimit = Number(totalQuantity);

  function selectAddOn(event) {
    const type = event.target.value;
    if (!type) return;

    onChange([
      ...addOns,
      type === "Collar"
        ? { type }
        : {
            type,
            quantity: "1",
          },
    ]);
    setSelectedType("");
  }

  function updateAddOn(index, changes) {
    onChange(
      addOns.map((addOn, addOnIndex) =>
        addOnIndex === index ? { ...addOn, ...changes } : addOn,
      ),
    );
  }

  return (
    <section className="space-y-4 rounded-xl border border-primary/30 bg-neutral-900/50 p-4 sm:col-span-2">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-sm font-semibold">Optional Add-Ons</h2>
          <p className="mt-1 text-xs text-text-muted">
            Assign each add-on to only the pieces that need it.
          </p>
        </div>
        <select
          aria-label="Select add-on"
          value={selectedType}
          onChange={selectAddOn}
          className="min-h-11 w-full rounded-lg border border-border bg-neutral-900 px-3 py-2.5 text-sm text-text-primary outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/20 sm:w-auto"
        >
          <option value="">+ Select Add-On</option>
          {getClothingAddOnTypes(clothingType).map((type) => (
            <option key={type} value={type}>{type}</option>
          ))}
        </select>
      </div>

      {addOns.length === 0 ? (
        <p className="text-sm text-text-muted">No add-ons selected.</p>
      ) : (
        <div className="space-y-3">
          {addOns.map((addOn, index) => {
            const quantityError = errors[`addOns.${index}.quantity`];
            const sizeError = errors[`addOns.${index}.size`];
            const rate = {
              Collar: "+RM2 per piece",
            }[addOn.type];

            return (
              <div
                key={`${addOn.type}-${index}`}
                className={`grid gap-3 rounded-lg border border-border bg-surface p-3 sm:items-end ${
                  addOn.type === "Collar"
                    ? "sm:grid-cols-[minmax(0,1fr)_auto]"
                    : "sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]"
                }`}
              >
                <div className="min-w-0">
                  <p className="text-sm font-medium">{addOn.type}</p>
                  <p className="mt-1 text-xs text-text-muted">{rate}</p>
                  {errors[`addOns.${index}.type`] && (
                    <p role="alert" className="mt-1 text-sm text-danger">
                      {errors[`addOns.${index}.type`]}
                    </p>
                  )}
                </div>

                {addOn.type !== "Collar" && (
                <label className="flex flex-col gap-1.5 text-sm font-medium">
                  How many pieces?
                  <input
                    type="number"
                    min="1"
                    max={Number.isInteger(quantityLimit) && quantityLimit > 0 ? quantityLimit : undefined}
                    inputMode="numeric"
                    value={addOn.quantity}
                    onChange={(event) =>
                      updateAddOn(index, { quantity: event.target.value })
                    }
                    aria-invalid={Boolean(quantityError)}
                    className={`min-h-11 w-full rounded-lg border bg-neutral-900 px-3 py-2.5 text-sm text-text-primary outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/20 ${
                      quantityError ? "border-danger" : "border-border"
                    }`}
                  />
                  {quantityError && (
                    <span role="alert" className="text-sm text-danger">
                      {quantityError}
                    </span>
                  )}
                </label>
                )}

                {addOn.type === "Extra Size" && (
                  <label className="flex flex-col gap-1.5 text-sm font-medium">
                    Size
                    <select
                      value={addOn.size || ""}
                      onChange={(event) =>
                        updateAddOn(index, { size: event.target.value })
                      }
                      aria-invalid={Boolean(sizeError)}
                      className={`min-h-11 w-full rounded-lg border bg-neutral-900 px-3 py-2.5 text-sm text-text-primary outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/20 ${
                        sizeError ? "border-danger" : "border-border"
                      }`}
                    >
                      <option value="" disabled>Select size</option>
                      {clothingExtraSizeOptions.map((size) => (
                        <option key={size} value={size}>{size}</option>
                      ))}
                    </select>
                    {sizeError && (
                      <span role="alert" className="text-sm text-danger">
                        {sizeError}
                      </span>
                    )}
                  </label>
                )}

                <DestructiveButton
                  type="button"
                  aria-label={`Remove ${addOn.type} add-on`}
                  onClick={() =>
                    onChange(addOns.filter((_, addOnIndex) => addOnIndex !== index))
                  }
                  className="w-full sm:w-auto"
                >
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 24 24"
                    className="size-4"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                  >
                    <path d="M3 6h18M8 6V4h8v2m-11 0 1 14h12l1-14M10 10v6m4-6v6" />
                  </svg>
                  Remove
                </DestructiveButton>
              </div>
            );
          })}
        </div>
      )}

      {(addOnQuantityError || errors.addOns) && (
        <p role="alert" className="text-sm text-danger">
          {addOnQuantityError || errors.addOns}
        </p>
      )}
    </section>
  );
}

function PriceSummary({
  className,
  total,
  hasEstimate,
  currentEstimate,
  serviceType,
  pricingDetails,
  cartCount,
  hasUnpricedCartItems,
}) {
  let message = "Add priced items to see an estimate.";
  if (
    serviceType === "Flyers / Brochures" &&
    pricingDetails.size === "DL"
  ) {
    message = "DL is quoted separately.";
  } else if (serviceType && currentEstimate === null) {
    message =
      cartCount > 0
        ? "Complete this item to add its estimate; the total includes items already in the cart."
        : "Complete the required options to see this item's estimate.";
  } else if (currentEstimate !== null) {
    message = `Includes this item and ${cartCount} item${cartCount === 1 ? "" : "s"} already added.`;
  } else if (cartCount > 0) {
    message = `Cart estimate for ${cartCount} added item${cartCount === 1 ? "" : "s"}.`;
  }

  return (
    <aside
      aria-live="polite"
      aria-label="Quotation price estimate"
      className={`rounded-2xl border border-primary/40 bg-surface p-4 shadow-xl ${className}`}
    >
      <p className="text-sm font-medium text-text-secondary">Estimated Total</p>
      <p className="mt-1 text-2xl font-bold text-primary">
        {hasEstimate ? formatCurrency(total) : "—"}
      </p>
      <p className="mt-1 text-xs leading-5 text-text-muted">{message}</p>
      {hasUnpricedCartItems && (
        <p className="mt-2 text-xs leading-5 text-warning">
          Some cart items are priced on request and are not included in this total.
        </p>
      )}
    </aside>
  );
}

function SuccessPage({ userMenu }) {
  const navigate = useNavigate();

  return (
    <main className="min-h-screen bg-background px-4 py-3 text-text-primary sm:px-6 sm:py-6">
      <div className="mx-auto w-full max-w-[640px]">
        <PageHeader onBack={() => navigate("/")} userMenu={userMenu} />
        <Card className="mt-8 px-5 py-10 text-center sm:px-10">
          <div className="mx-auto flex size-14 items-center justify-center rounded-full bg-success/15 text-success">
            <svg aria-hidden="true" viewBox="0 0 24 24" className="size-7" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="m5 12 4 4L19 6" />
            </svg>
          </div>
          <h1 className="mt-5 text-2xl font-bold tracking-tight">Quotation request submitted</h1>
          <p className="mx-auto mt-3 max-w-md text-sm leading-6 text-text-secondary">
            Thank you. We received your request and will send you a price soon.
          </p>
          <button
            type="button"
            onClick={() => navigate("/request-quotation")}
            className="mt-7 inline-flex min-h-11 items-center justify-center rounded-lg bg-primary px-5 py-2.5 text-sm font-semibold text-neutral-900 transition hover:bg-primary-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            Back to quotation form
          </button>
        </Card>
      </div>
    </main>
  );
}

export default App;
