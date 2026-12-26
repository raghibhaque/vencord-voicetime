/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 rgbscene
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { Button } from "@components/Button";
import ErrorBoundary from "@components/ErrorBoundary";
import { FormSwitch } from "@components/FormSwitch";
import { copyWithToast } from "@utils/discord";
import { Logger } from "@utils/Logger";
import { useForceUpdater } from "@utils/react";
import type { RenderModalProps } from "@vencord/discord-types";
import { Modal, openModal, TextInput, useEffect, useState } from "@webpack/common";

import { cl } from "./components";
import { formatTime } from "./time";
import {
    getUploadStatus, getWebPage, NEW_TOKEN_URL, replaceToken, setShowNames, turnOffWebPage, turnOnWebPage, UploadError
} from "./webPage";

const openLink = (url: string) => VencordNative.native.openExternal(url);

function TokenSteps({ token, setToken }: { token: string; setToken(token: string): void; }) {
    return (
        <>
            <div className={cl("step")}>
                <span>
                    <b>1. Make a GitHub token.</b> The form is filled in for you, so just press Generate token at the
                    bottom. It can only edit your gists, and it lasts a year.
                </span>
                <Button size="small" onClick={() => openLink(NEW_TOKEN_URL)}>Open GitHub</Button>
            </div>
            <div className={cl("step")}>
                <b>2. Paste it here.</b>
                <TextInput type="password" placeholder="github_pat_..." value={token} onChange={setToken} />
            </div>
        </>
    );
}

const WebPageModal = ErrorBoundary.wrap((props: RenderModalProps) => {
    const [token, setToken] = useState("");
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string>();
    const forceUpdate = useForceUpdater();

    useEffect(() => {
        const interval = setInterval(forceUpdate, 1000);
        return () => clearInterval(interval);
    }, []);

    const page = getWebPage();
    const status = getUploadStatus();
    const needsToken = !page || status.needsToken;

    async function run(action: () => Promise<void>) {
        setBusy(true);
        setError(undefined);
        try {
            await action();
            setToken("");
        } catch (e) {
            new Logger("VoiceTime").error("Web page action failed", e);
            setError(e instanceof UploadError ? e.message : "Something went wrong. Try again.");
        }
        setBusy(false);
    }

    const message = error ?? status.error;

    return (
        <Modal
            {...props}
            size="sm"
            title="Web page"
            subtitle="See your stats on your phone or in any browser. Anyone with the link can see them."
            notice={message ? { message, type: "critical", role: "alert" } : undefined}
            actions={[
                ...(page ? [{
                    text: "Turn off",
                    variant: "secondary" as const,
                    disabled: busy,
                    onClick: () => run(turnOffWebPage)
                }] : []),
                ...(needsToken ? [{
                    text: page ? "Save token" : "Turn on",
                    variant: "primary" as const,
                    disabled: busy || !token.trim(),
                    loading: busy,
                    onClick: () => run(() => (page ? replaceToken : turnOnWebPage)(token.trim()))
                }] : [])
            ]}
        >
            <div className={cl("modal")}>
                {page && (
                    <>
                        <div className={cl("step")}>
                            <span className={cl("link")}>{page.url}</span>
                            <div className={cl("link-buttons")}>
                                <Button size="small" onClick={() => copyWithToast(page.url, "Link copied")}>Copy link</Button>
                                <Button size="small" variant="secondary" onClick={() => openLink(page.url)}>Open</Button>
                            </div>
                            {status.uploadedAt && (
                                <span className={cl("muted")}>Updated {formatTime(Date.now() - status.uploadedAt)} ago</span>
                            )}
                        </div>
                        <FormSwitch
                            title="Show server, channel and game names"
                            description="Turning this off makes a new link, so the old one stops showing them."
                            value={page.showNames}
                            disabled={busy}
                            onChange={showNames => run(() => setShowNames(showNames))}
                            hideBorder
                        />
                        <span className={cl("muted")}>
                            It updates when you leave a call and every 10 minutes during one. Turning it off deletes the
                            uploaded copy, not your stats in Discord.
                        </span>
                    </>
                )}
                {needsToken && <TokenSteps token={token} setToken={setToken} />}
            </div>
        </Modal>
    );
});

export const openWebPageModal = () => openModal(props => <WebPageModal {...props} />);
