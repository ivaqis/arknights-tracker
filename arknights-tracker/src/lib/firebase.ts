import type { FirebaseApp } from "firebase/app";
import type { Auth, GoogleAuthProvider } from "firebase/auth";
import type { Firestore } from "firebase/firestore";
import type { Analytics } from "firebase/analytics";

const firebaseConfig = {
    apiKey: "AIzaSyBAb_-9hmyvEo8RWoGO1GfRkHeXXBNJROc",
    authDomain: "goyfield-73.firebaseapp.com",
    projectId: "goyfield-73",
    storageBucket: "goyfield-73.firebasestorage.app",
    messagingSenderId: "161639610368",
    appId: "1:161639610368:web:13e0170cdcb02e3b66c0e5",
    measurementId: "G-5VDE9YMJX5"
};

let appPromise: Promise<FirebaseApp> | null = null;
let authPromise: Promise<{
    auth: Auth;
    provider: GoogleAuthProvider;
    signInWithPopup: typeof import("firebase/auth").signInWithPopup;
    signOut: typeof import("firebase/auth").signOut;
    onAuthStateChanged: typeof import("firebase/auth").onAuthStateChanged;
}> | null = null;
let dbPromise: Promise<{
    db: Firestore;
    doc: typeof import("firebase/firestore").doc;
    getDoc: typeof import("firebase/firestore").getDoc;
    setDoc: typeof import("firebase/firestore").setDoc;
    serverTimestamp: typeof import("firebase/firestore").serverTimestamp;
}> | null = null;
let analyticsPromise: Promise<{
    analytics: Analytics;
    logEvent: typeof import("firebase/analytics").logEvent;
}> | null = null;

async function getFirebaseApp(): Promise<FirebaseApp> {
    if (!appPromise) {
        appPromise = import("firebase/app").then(({ initializeApp, getApps, getApp }) =>
            !getApps().length ? initializeApp(firebaseConfig) : getApp()
        );
    }
    return appPromise;
}

export async function getFirebaseAuth() {
    if (!authPromise) {
        authPromise = Promise.all([getFirebaseApp(), import("firebase/auth")]).then(([app, authMod]) => ({
            auth: authMod.getAuth(app),
            provider: new authMod.GoogleAuthProvider(),
            signInWithPopup: authMod.signInWithPopup,
            signOut: authMod.signOut,
            onAuthStateChanged: authMod.onAuthStateChanged
        }));
    }
    return authPromise;
}

export async function getFirebaseDb() {
    if (!dbPromise) {
        dbPromise = Promise.all([getFirebaseApp(), import("firebase/firestore")]).then(([app, fsMod]) => ({
            db: fsMod.getFirestore(app),
            doc: fsMod.doc,
            getDoc: fsMod.getDoc,
            setDoc: fsMod.setDoc,
            serverTimestamp: fsMod.serverTimestamp
        }));
    }
    return dbPromise;
}

function hasAnalyticsConsent(): boolean {
    if (typeof window === "undefined") return false;
    try {
        return localStorage.getItem("cookie_consent") === "accepted";
    } catch {
        return false;
    }
}

export async function initAnalytics() {
    if (!hasAnalyticsConsent()) return null;
    try {
        if (!analyticsPromise) {
            analyticsPromise = Promise.all([getFirebaseApp(), import("firebase/analytics")]).then(([app, mod]) => ({
                analytics: mod.getAnalytics(app),
                logEvent: mod.logEvent
            }));
        }
        return await analyticsPromise;
    } catch {
        return null;
    }
}

export async function logAnalyticsEvent(eventName: string, params?: Record<string, unknown>): Promise<void> {
    const ctx = await initAnalytics();
    if (ctx?.analytics) {
        ctx.logEvent(ctx.analytics, eventName, params);
    }
}
