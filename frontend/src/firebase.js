import { initializeApp } from "firebase/app";
import { getAuth, GoogleAuthProvider } from "firebase/auth";

const firebaseConfig = {
  projectId: "multi-do-v1-4321",
  appId: "1:211809074611:web:6a273aebc3650b7eb0dfc6",
  storageBucket: "multi-do-v1-4321.firebasestorage.app",
  apiKey: "AIzaSyBnkIP4e6d18P0zZ3srMKAyBULznCnZRnU",
  authDomain: "multi-do-v1-4321.firebaseapp.com",
  messagingSenderId: "211809074611",
};

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
