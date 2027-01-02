import {StoreLanguageProvider} from "./store-language";
import StoreRefresh from "./components/StoreRefresh";
import type {Metadata,Viewport} from "next";
import StoreShell from "./components/StoreShell";
import StoreSeo from "./components/StoreSeo";
import StoreTheme from "./components/StoreTheme";
import PwaRegister from "./components/PwaRegister";
import ShoppingOverlay from "./components/ShoppingOverlay";
import StickyCartBar from "./components/StickyCartBar";
import CartCustomization from "./components/CartCustomization";
import WhatsAppButton from "./components/WhatsAppButton";
import StoreAssistant from "./components/StoreAssistant";
import "./sticky-cart.css";
import "./globals.css";
import "./variant-availability.css";
import "./checkout.css";
import "./watermark.css";
import "./highlights.css";
import "./store-layout.css";
import "./floating-actions.css";
import "./storefront-experience.css";
// Theme rules: every selector is scoped to html[data-theme="<id>"], so other themes are untouched.
import "./themes/rooms.css";
// 1.10.5: tidier buy box and the «يُطلب معه عادةً» strip; after the themes so its layout wins.
import "./product-buybox.css";
import "./order-page.css";
// 1.12.1: the chosen option stands out in every theme; last so it wins.
import "./store-assistant.css";
import "./selected-choice.css";

export const metadata:Metadata={
 title:{default:"المتجر",template:"%s | المتجر"},
 description:"",
 applicationName:"المتجر",
 manifest:"/manifest.webmanifest",
 icons:{
  icon:[{url:"/_store/favicon?v=1.3.0"}],
  apple:[{url:"/_store/favicon?v=1.3.0"}]
 },
 appleWebApp:{capable:true,statusBarStyle:"default",title:"المتجر"},
 formatDetection:{telephone:false}
};

export const viewport:Viewport={
 width:"device-width",
 initialScale:1,
 viewportFit:"cover",
 themeColor:"#475569"
};

export default function RootLayout({children}:{children:React.ReactNode}){
 // lang/dir are written by the worker from the store's language settings; StoreLanguageProvider keeps them in sync.
 return <html suppressHydrationWarning><body><StoreLanguageProvider><StoreRefresh/><StoreSeo/><StoreTheme/><PwaRegister/><StoreShell>{children}</StoreShell><StickyCartBar/><ShoppingOverlay/><CartCustomization/><WhatsAppButton/><StoreAssistant/></StoreLanguageProvider></body></html>
}


