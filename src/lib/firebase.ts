
// Import the functions you need from the SDKs you need
import {initializeApp, getApp, getApps} from 'firebase/app';
import {getAuth} from 'firebase/auth';
import {getFirestore} from 'firebase/firestore';

// Your web app's Firebase configuration
// For Firebase JS SDK v7.20.0 and later, measurementId is optional
const firebaseConfig = {
  apiKey: "AIzaSyDkcnExlqbMmr9fm93CPN9uORGsr5xKoXk-G-0Jd-4",
  authDomain: "zukko-smart-school.firebaseapp.com",
  projectId: "zukko-smart-school",
  storageBucket: "zukko-smart-school.appspot.com",
  messagingSenderId: "820128223377",
  appId: "1:820128223377:web:c40b4d55f76a913d3e2f30",
  measurementId: "G-F0FLEXKKGQ"
};

// Initialize Firebase
const app = !getApps().length ? initializeApp(firebaseConfig) : getApp();
const db = getFirestore(app);
const auth = getAuth(app);

export {app, db, auth};
