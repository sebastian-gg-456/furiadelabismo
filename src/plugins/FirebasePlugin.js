import { getApp, getApps, initializeApp } from "firebase/app";
import {
    GithubAuthProvider,
    createUserWithEmailAndPassword,
    getAuth,
    onAuthStateChanged,
    signInAnonymously as firebaseSignInAnonymously,
    signInWithEmailAndPassword,
    signInWithPopup,
} from "firebase/auth";
import {
    addDoc,
    collection,
    doc,
    getDoc,
    getDocs,
    getFirestore,
    increment,
    limit,
    orderBy,
    query,
    serverTimestamp,
    setDoc,
} from "firebase/firestore";

// Firebase: autenticación, perfiles y guardado de progreso.
const firebaseConfig = {
    apiKey: "AIzaSyBJp04PGtCSxFauOWJIRua0HHwNIgfYGxg",
    authDomain: "furiadelabismo.firebaseapp.com",
    projectId: "furiadelabismo",
    storageBucket: "furiadelabismo.firebasestorage.app",
    messagingSenderId: "616424051455",
    appId: "1:616424051455:web:ba10d90b1e7e65158f32ca",
    measurementId: "G-KJSH79BGXX",
};

export default class FirebasePlugin extends Phaser.Plugins.BasePlugin {
    constructor(pluginManager) {
        super(pluginManager);

        this.app = getApps().length ? getApp() : initializeApp(firebaseConfig);
        this.auth = getAuth(this.app);
        this.db = getFirestore(this.app);

        this.user = this.auth.currentUser || null;
        this._loggedInCallbacks = [];
        this._unsubscribeAuth = onAuthStateChanged(this.auth, (user) => {
            this.user = user || null;
            if (user) {
                this._loggedInCallbacks.forEach((cb) => {
                    try {
                        cb(user);
                    } catch (error) {
                        console.warn("onLoggedIn callback failed:", error);
                    }
                });
            }
        });
    }

    destroy() {
        if (this._unsubscribeAuth) {
            this._unsubscribeAuth();
            this._unsubscribeAuth = null;
        }
        super.destroy();
    }

    onLoggedIn(callback) {
        if (typeof callback !== "function") return;
        this._loggedInCallbacks.push(callback);
        if (this.user) {
            callback(this.user);
        }
    }

    async createUserWithEmail(email, password) {
        const result = await createUserWithEmailAndPassword(
            this.auth,
            email,
            password,
        );
        return result.user;
    }

    async signInWithEmail(email, password) {
        const result = await signInWithEmailAndPassword(
            this.auth,
            email,
            password,
        );
        return result.user;
    }

    async signInAnonymously() {
        if (this.user) return this.user;
        const result = await firebaseSignInAnonymously(this.auth);
        return result.user;
    }

    async ensureSignedIn() {
        if (this.user) return this.user;
        return this.signInAnonymously();
    }

    async signInWithGithub() {
        const provider = new GithubAuthProvider();
        const result = await signInWithPopup(this.auth, provider);
        return result.user;
    }

    getUser() {
        return this.user;
    }

    async saveGameData(gameData) {
        if (!this.user) {
            throw new Error("No authenticated user to save game data");
        }

        const userGameDoc = doc(this.db, "users", this.user.uid, "gameData", "latest");
        const payload = {
            ...gameData,
            uid: this.user.uid,
            updatedAt: serverTimestamp(),
        };

        await setDoc(userGameDoc, payload, { merge: true });
        return payload;
    }

    async loadGameData() {
        if (!this.user) return null;

        const userGameDoc = doc(this.db, "users", this.user.uid, "gameData", "latest");
        const snapshot = await getDoc(userGameDoc);
        return snapshot.exists() ? snapshot.data() : null;
    }

    async recordMatchStart(matchData = {}) {
        if (!this.user) {
            throw new Error("No authenticated user to record match start");
        }

        const matchesCollection = collection(this.db, "users", this.user.uid, "matches");
        const eventPayload = {
            uid: this.user.uid,
            eventType: "match_start",
            createdAt: serverTimestamp(),
            ...matchData,
        };

        const matchRef = await addDoc(matchesCollection, eventPayload);

        const statsDoc = doc(this.db, "users", this.user.uid, "stats", "global");
        await setDoc(
            statsDoc,
            {
                uid: this.user.uid,
                playCount: increment(1),
                lastMatchAt: serverTimestamp(),
                lastMode: matchData.mode || null,
                lastMap: matchData.map || null,
                lastPlayer1Index: matchData.player1Index ?? null,
                lastPlayer2Index: matchData.player2Index ?? null,
            },
            { merge: true },
        );

        return { id: matchRef.id, ...eventPayload };
    }

    async incrementButtonPressCount(count = 1, metadata = {}) {
        if (!this.user) {
            throw new Error("No authenticated user to increment button count");
        }

        const step = Number.isFinite(Number(count)) ? Math.max(1, Number(count)) : 1;
        const statsDoc = doc(this.db, "users", this.user.uid, "stats", "global");
        await setDoc(
            statsDoc,
            {
                uid: this.user.uid,
                buttonPressCount: increment(step),
                lastButtonPressAt: serverTimestamp(),
                lastButtonPressScene: metadata.scene || null,
                lastButtonPressSource: metadata.source || null,
            },
            { merge: true },
        );

        const userGameDoc = doc(this.db, "users", this.user.uid, "gameData", "latest");
        await setDoc(
            userGameDoc,
            {
                uid: this.user.uid,
                buttonPressCount: increment(step),
                lastInputAt: serverTimestamp(),
                lastInputScene: metadata.scene || null,
            },
            { merge: true },
        );

        return { count: step };
    }

    async addHighScore({ name, score }) {
        if (!this.user) {
            throw new Error("No authenticated user to add high score");
        }

        const payload = {
            uid: this.user.uid,
            name: name || this.user.displayName || "Anonimo",
            score: Number(score) || 0,
            createdAt: serverTimestamp(),
        };

        const ref = await addDoc(collection(this.db, "highscores"), payload);
        return { id: ref.id, ...payload };
    }

    async getHighScores() {
        const q = query(
            collection(this.db, "highscores"),
            orderBy("score", "desc"),
            limit(10),
        );

        const snap = await getDocs(q);
        return snap.docs.map((docSnap) => ({ id: docSnap.id, ...docSnap.data() }));
    }
}