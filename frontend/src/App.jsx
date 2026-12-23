import React, { useEffect, useState } from "react";
import { ToastContainer } from 'react-toastify';
import {
    LuCircleCheck,
    LuShieldAlert,
    LuTriangleAlert,
    LuSparkles,
    LuBell,
} from 'react-icons/lu';
import 'react-toastify/dist/ReactToastify.css';
import AppRouter from './router';
import ErrorBoundary from './components/ErrorBoundary';
import InstallPrompt from './components/pwa/InstallPrompt';
import { applyUpdate } from './utils/pwa';

const renderIslandIcon = ({ type }) => {
    switch (type) {
        case 'success':
            return (
                <span className="rs-di-orb success" aria-hidden="true">
                    <LuCircleCheck size={13} />
                </span>
            );
        case 'error':
            return (
                <span className="rs-di-orb error" aria-hidden="true">
                    <LuShieldAlert size={13} />
                </span>
            );
        case 'warning':
            return (
                <span className="rs-di-orb warning" aria-hidden="true">
                    <LuTriangleAlert size={13} />
                </span>
            );
        case 'info':
            return (
                <span className="rs-di-orb info" aria-hidden="true">
                    <LuSparkles size={13} />
                </span>
            );
        default:
            return (
                <span className="rs-di-orb default" aria-hidden="true">
                    <LuBell size={13} />
                </span>
            );
    }
};

function App() {
    // Surfaced when a new service worker is waiting (app update available).
    const [updateReg, setUpdateReg] = useState(null);

    useEffect(() => {
        const onUpdate = (e) => setUpdateReg(e.detail);
        window.addEventListener("rs-sw-update", onUpdate);
        // Clear the stale-chunk reload guard only AFTER the app has run for a
        // few seconds. Lazy-route chunk errors happen AFTER mount, so clearing
        // it immediately would re-arm the guard and cause an infinite reload
        // loop when a chunk keeps failing. Waiting means a genuine later deploy
        // can still recover once, but a persistent failure shows the error
        // fallback instead of looping.
        const t = setTimeout(() => {
            try { sessionStorage.removeItem("rs-chunk-reloaded"); } catch { /* ignore */ }
        }, 8000);
        return () => { clearTimeout(t); window.removeEventListener("rs-sw-update", onUpdate); };
    }, []);

    return (
        <>
            <ErrorBoundary>
                <AppRouter />
            </ErrorBoundary>
            <ToastContainer
                position="top-center"
                autoClose={2200}
                theme="dark"
                newestOnTop
                closeOnClick
                pauseOnHover
                pauseOnFocusLoss={false}
                draggable={false}
                closeButton={false}
                className="rs-di-container"
                toastClassName="rs-di-toast"
                icon={renderIslandIcon}
            />
            <InstallPrompt />
            {updateReg && (
                <div className="pwa-update" role="alert">
                    <span>A new version is available.</span>
                    <button onClick={() => applyUpdate(updateReg)}>Update</button>
                </div>
            )}
        </>
    );
}

export default App;
