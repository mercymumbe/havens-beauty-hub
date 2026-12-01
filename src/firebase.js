// Import the functions you need from the SDKs you need
import { initializeApp } from "firebase/app";
// TODO: Add SDKs for Firebase products that you want to use
// https://firebase.google.com/docs/web/setup#available-libraries

// Your web app's Firebase configuration
VITE_FIREBASE_API_KEY=AIzaSyCqnY_vgjlV24WFkIfWMX9sEUrRZbiqtUI
VITE _FIREBASE_AUTH_DOMAIN=stock-inventory-mgt-2ec99.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=stock-inventory-mgt-2ec99
VITE_FIREBASE_STORAGE_BUCKET=stock-inventory-mgt-2ec99.firebasestorage.app
VITE_FIREBASE_MESSAGING_SENDER_ID=859012887298
VITE_FIREBASE_APP_ID=1:859012887298:web:7393587f857c66e4a5c81b

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: "stock-inventory-mgt-2ec99.firebaseapp.com",
  projectId: "stock-inventory-mgt-2ec99",
  storageBucket: "stock-inventory-mgt-2ec99.firebasestorage.app",
  messagingSenderId: "859012887298",
  appId: "1:859012887298:web:7393587f857c66e4a5c81b"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);