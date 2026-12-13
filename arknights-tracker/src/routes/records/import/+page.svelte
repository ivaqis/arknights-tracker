<script>
    import { goto } from "$app/navigation";
    import { fetchGetImport } from "$lib/api/import/fetchGetImport.ts";
    import { fetchPostImport } from "$lib/api/import/fetchPostImport";
    import { fetchSyncPulls } from "$lib/api/syncPulls/fetchSyncPulls";
    import { PullParser } from "$lib/classes/pulls/PullParser";

    import Button from "$lib/components/Button.svelte";
    import Checkbox from "$lib/components/Checkbox.svelte";
    import Icon from "$lib/components/Icon.svelte";
    import ConfirmationModal from "$lib/components/modals/ConfirmationModal.svelte";

    import FileDropzone from "$lib/components/records/import/FileDropzone.svelte";
    import ImportInstructions from "$lib/components/records/import/ImportInstructions.svelte";
    import ImportPreviewReport from "$lib/components/records/import/ImportPreviewReport.svelte";
    import SavedTokensList from "$lib/components/records/import/SavedTokensList.svelte";
    import Tooltip from "$lib/components/Tooltip.svelte";
    import { t } from "$lib/i18n";
    import { accountStore } from "$lib/stores/accounts";
    import { pullData } from "$lib/stores/pulls";
    import { onMount } from "svelte";
    import { get } from "svelte/store";
    import { scrollHorizontalPeek } from "$lib/utils/autoScroll";

    let platformTab = "pc-web";
    let urlInput = "";
    let showToken = false;
    $: isTokenPlatform = platformTab === "android" || platformTab === "pc-web" || platformTab === "pc2" || platformTab === "pc3";

    function validateTokenOrUrl(raw) {
        if (!raw || !raw.trim()) return null;
        const val = raw.trim();

        if (val.startsWith("http://") || val.startsWith("https://")) {
            if (!val.startsWith("https://")) return false;
            try {
                const parsed = new URL(val);
                const host = parsed.hostname.toLowerCase();
                if (host !== "ef-webview.gryphline.com" && !host.endsWith(".gryphline.com")) {
                    return false;
                }
                const u8 = parsed.searchParams.get("u8_token") || parsed.searchParams.get("token");
                if (!u8) return false;
                const decoded = PullParser.safeDecodeURIComponent(u8).trim();
                return /^[A-Za-z0-9+/=_-]+$/.test(decoded) && /[a-zA-Z]/.test(decoded) && decoded.length >= 20 && decoded.length <= 256;
            } catch {
                return false;
            }
        }

        let token = val;
        if (val.startsWith("{") && val.endsWith("}")) {
            try {
                const obj = JSON.parse(val);
                token = obj.token || obj.data?.content || obj.content || "";
            } catch {
                return false;
            }
        } else if (val.includes('"token"')) {
            const m = val.match(/"token"\s*:\s*"([^"]+)"/);
            if (m && m[1]) token = m[1];
        }

        token = PullParser.safeDecodeURIComponent(token).trim();
        if (!token) return false;
        return /^[A-Za-z0-9+/=_-]+$/.test(token) && /[a-zA-Z]/.test(token) && token.length >= 20 && token.length <= 256;
    }

    $: isInputValid = (() => {
        if (!urlInput) return null;
        if (isInputError && errorMsg !== $t("import.error_token_name")) return false;
        return validateTokenOrUrl(urlInput);
    })();
    let realImportUrl = "";
    let importedServerId = null;
    let isLoading = false;
    let previewReport = null;
    let pendingData = null;
    let signedSyncToken = null;
    let errorMsg = "";
    let warningMsg = "";
    let isGlobalStatsEnabled = true;
    let isGlobalStatsLoaded = false;
    let isRecoveryEnabled = false;
    let activeImportRecovery = false;
    let activeTab = "new";
    let selectedServer = "3";
    let isSaveTokenEnabled = false;
    let tokenName = "";
    let savedTokens = [];
    let isInputError = false;
    let selectedFileName = "";
    let lastParsedPulls = null;
    let toolsDevJsonInput = "";
    let endfieldTrackerJsonInput = "";
    let isDeleteModalOpen = false;
    let tokenToDeleteIndex = null;

    onMount(() => {
        loadSavedTokens();
        try {
            const savedGlobalStats = localStorage.getItem("ark_import_global_stats");
            if (savedGlobalStats !== null) {
                isGlobalStatsEnabled = savedGlobalStats === "true";
            }
        } catch (e) {
            console.error(e);
        }
        isGlobalStatsLoaded = true;
    });

    $: if (isGlobalStatsLoaded && typeof localStorage !== "undefined") {
        try {
            localStorage.setItem("ark_import_global_stats", String(isGlobalStatsEnabled));
        } catch (e) {
            console.error(e);
        }
    }

    function loadSavedTokens() {
        try {
            const raw = localStorage.getItem("ark_saved_tokens");
            if (raw) savedTokens = JSON.parse(raw);
        } catch (e) {
            console.error(e);
        }
    }

    function extractServerFromUrl(url) {
        if (!url) return null;
        try {
            const parsed = new URL(url);
            return parsed.searchParams.get("server");
        } catch {
            const match = url.match(/[?&]server=([^&#\s]+)/);
            return match ? match[1] : null;
        }
    }

    function updateServerInUrl(url, server) {
        if (!url || !server) return url;
        try {
            const parsed = new URL(url);
            parsed.searchParams.set("server", server);
            return parsed.toString();
        } catch {
            if (url.includes("server=")) {
                return url.replace(/([?&]server=)[^&#\s]*/, `$1${server}`);
            }
            const sep = url.includes("?") ? "&" : "?";
            return `${url}${sep}server=${server}`;
        }
    }

    function saveTokenToStorage(name, value, serverOverride = null, isUrl = false) {
        try {
            const trimmed = (value || "").trim();
            if (!trimmed) return;

            if (isUrl) {
                const srv = serverOverride || selectedServer || extractServerFromUrl(trimmed) || "3";
                const finalUrl = updateServerInUrl(trimmed, srv);
                if (savedTokens.some((item) => item.url && (item.url === finalUrl || item.url === trimmed))) return;
                const newEntry = { name, type: "url", url: finalUrl, server: srv, date: Date.now() };
                const newList = [newEntry, ...savedTokens];
                localStorage.setItem("ark_saved_tokens", JSON.stringify(newList));
                savedTokens = newList;
            } else {
                const { token: cleanToken, serverId: parsedServer } = parseInputToken(trimmed);
                if (!cleanToken) return;
                const srv = serverOverride || selectedServer || parsedServer || "3";
                if (savedTokens.some((item) => item.token === cleanToken && (!item.server || item.server === srv))) return;
                const newEntry = { name, type: "token", token: cleanToken, server: srv, date: Date.now() };
                const newList = [newEntry, ...savedTokens];
                localStorage.setItem("ark_saved_tokens", JSON.stringify(newList));
                savedTokens = newList;
            }
        } catch (e) {
            console.error(e);
        }
    }

    function requestDeleteToken(index) {
        tokenToDeleteIndex = index;
        isDeleteModalOpen = true;
    }

    function confirmDeleteToken() {
        if (tokenToDeleteIndex === null) return;
        const newList = [...savedTokens];
        newList.splice(tokenToDeleteIndex, 1);
        savedTokens = newList;
        localStorage.setItem("ark_saved_tokens", JSON.stringify(newList));
        isDeleteModalOpen = false;
        tokenToDeleteIndex = null;
    }

    function cancelDeleteToken() {
        isDeleteModalOpen = false;
        tokenToDeleteIndex = null;
    }

    function handleServerChange(newServer) {
        selectedServer = newServer;
        if (urlInput) {
            if (urlInput.startsWith("http")) {
                urlInput = updateServerInUrl(urlInput, newServer);
                realImportUrl = updateServerInUrl(realImportUrl, newServer);
            } else {
                realImportUrl = PullParser.buildImportUrl(urlInput, selectedServer);
            }
        }
    }

    function selectToken(item) {
        if (!item) return;
        let srv = item.server || extractServerFromUrl(item.url);
        if (!srv && item.name) {
            const nameLower = item.name.toLowerCase();
            if (nameLower.includes("asia") || nameLower.includes("азия")) {
                srv = "2";
            } else if (nameLower.includes("america") || nameLower.includes("америк") || nameLower.includes("europe") || nameLower.includes("европ")) {
                srv = "3";
            }
        }
        if (srv === "2" || srv === "3") {
            selectedServer = srv;
        }
        if (item.token) {
            urlInput = item.token;
            realImportUrl = PullParser.buildImportUrl(item.token, selectedServer);
        } else {
            let url = item.url || "";
            if (url && (srv === "2" || srv === "3")) {
                url = updateServerInUrl(url, srv);
            }
            urlInput = url;
            realImportUrl = url;
        }
        activeTab = "new";
        isSaveTokenEnabled = false;
        errorMsg = "";
    }

    function parseInputToken(raw) {
        let clean = (raw || "").trim();
        let sId = selectedServer;
        if (clean.includes("token") || (clean.startsWith("{") && clean.endsWith("}"))) {
            let unquoted = clean;
            if ((unquoted.startsWith("'") && unquoted.endsWith("'")) || (unquoted.startsWith('"') && unquoted.endsWith('"'))) {
                unquoted = unquoted.slice(1, -1);
            }
            try {
                const obj = JSON.parse(unquoted);
                if (obj.serverId === "2" || obj.serverId === "3") sId = String(obj.serverId);
                if (obj.token) clean = obj.token;
                else if (obj.data && obj.data.content) clean = obj.data.content;
                else if (obj.content) clean = obj.content;
            } catch {
                const serverMatch = unquoted.match(/"serverId"\s*:\s*"([23])"/);
                if (serverMatch) sId = serverMatch[1];
                const jsonMatch = unquoted.match(/"token"\s*:\s*"([^"]+)"/);
                if (jsonMatch && jsonMatch[1]) {
                    clean = jsonMatch[1];
                } else {
                    clean = unquoted.replace(/^{"token":"/, "").replace(/"}$/, "");
                }
            }
        }
        let token = clean;
        if (clean.startsWith("http")) {
            try {
                const parsed = new URL(clean);
                const u8 = parsed.searchParams.get("u8_token") || parsed.searchParams.get("token");
                if (u8) token = u8;
                const s = parsed.searchParams.get("server");
                if (s) sId = s;
            } catch {}
        }
        token = PullParser.safeDecodeURIComponent(token).trim();
        return { token, serverId: sId };
    }

    function handleInputProcessing(e) {
        const rawValue = e.target.value;
        errorMsg = "";
        isInputError = false;
        if (!rawValue) {
            urlInput = "";
            realImportUrl = "";
            return;
        }
        if (rawValue.trim().startsWith("http")) {
            const trimmed = rawValue.trim();
            const srv = extractServerFromUrl(trimmed);
            if (srv === "2" || srv === "3") {
                selectedServer = srv;
            }
            urlInput = trimmed;
            realImportUrl = trimmed;
            return;
        }
        const { token, serverId: parsedServerId } = parseInputToken(rawValue);
        if (!token) return;
        if (parsedServerId === "2" || parsedServerId === "3") {
            selectedServer = parsedServerId;
        }
        urlInput = token;
        e.target.value = token;
    }

    $: if (urlInput) {
        if (!urlInput.startsWith("http")) {
            realImportUrl = PullParser.buildImportUrl(urlInput, selectedServer);
        } else {
            realImportUrl = urlInput;
        }
    }

    function mapBackendError(backendMsg) {
        if (!backendMsg) return $t("import.error_unknown");
        if (backendMsg.includes("Invalid token") || backendMsg.includes("Token is invalid")) {
            return $t("import.error_invalid_token");
        }
        if (backendMsg.includes("Invalid domain")) {
            return $t("import.error_domain");
        }
        if (backendMsg.includes("No pulls found") || backendMsg.includes("expired")) {
            return $t("import.error_no_data");
        }
        if (backendMsg.includes("Profile not found")) {
            return $t("import.error_format");
        }
        return backendMsg;
    }

    function mapStreamCatchError(err) {
        const code = err?.code || "";
        const msg = err?.message || "";
        if (code === "ACCOUNT_MISMATCH_RECOVERY" || msg === "ACCOUNT_MISMATCH_RECOVERY") {
            return $t("import.error_account_mismatch_recovery");
        }
        if (code === "ACCOUNT_MISMATCH" || msg === "ACCOUNT_MISMATCH") {
            return $t("import.error_account_mismatch", err?.params || {});
        }
        if (msg === "RATE_LIMIT") {
            return $t("import.error_rate_limit");
        }
        if (msg === "NETWORK_ERROR" || msg.includes("Failed to fetch")) {
            return $t("import.error_network");
        }
        if (msg) {
            return msg;
        }
        return $t("import.error_unknown");
    }

    function getLastPullTimes(isRecovery = isRecoveryEnabled) {
        const lastPullTimes = {};

        const currentPullData = get(pullData);

        if (currentPullData && !isRecovery) {
            Object.entries(currentPullData).forEach(([catId, cat]) => {
                let maxTimeForCat = 0;
                if (cat.pulls && Array.isArray(cat.pulls)) {
                    cat.pulls.forEach((p) => {
                        const t = new Date(p.time).getTime();
                        if (t > maxTimeForCat) maxTimeForCat = t;
                    });
                }
                if (maxTimeForCat > 0) {
                    const targetKey = PullParser.isWeaponBanner(catId) ? "weapon" : catId;
                    lastPullTimes[targetKey] = Math.max(lastPullTimes[targetKey] || 0, maxTimeForCat);
                }
            });
        }

        return lastPullTimes;
    }

    async function handleUrlImport() {
        errorMsg = "";
        warningMsg = "";
        isInputError = false;
        const rawInput = (urlInput || "").trim();
        const isUrlInput = rawInput.startsWith("http");
        const urlToSend = realImportUrl || rawInput;

        if (!urlToSend || !urlToSend.trim()) {
            isInputError = true;
            errorMsg = $t("import.error_empty");
            return;
        }

        if (isSaveTokenEnabled && !tokenName.trim()) {
            const parsedCheck = parseInputToken(urlToSend);
            const alreadyExists = savedTokens.some((item) =>
                isUrlInput
                    ? item.url === rawInput || item.url === urlToSend
                    : item.token && item.token === parsedCheck.token
            );
            if (!alreadyExists) {
                isInputError = true;
                errorMsg = $t("import.error_token_name");
                return;
            }
        }

        if (urlToSend.startsWith("http:") && !urlToSend.startsWith("https:")) {
            isInputError = true;
            errorMsg = $t("import.error_https");
            return;
        }

        const { token, serverId } = parseInputToken(urlToSend);
        if (!token) {
            isInputError = true;
            errorMsg = $t("import.error_format");
            return;
        }

        isLoading = true;
        pendingData = null;
        signedSyncToken = null;
        importedServerId = null;

        previewReport = {
            status: "loading",
            totalAdded: 0,
            addedCount: {}
        };

        const primaryServer = (serverId === "2" || serverId === "3") ? serverId : (selectedServer === "2" || selectedServer === "3" ? selectedServer : "3");
        const serverCandidates = primaryServer === "2" ? ["2", "3"] : ["3", "2"];
        const selectedAccId = get(accountStore.selectedId);
        const isAccountHealed = typeof window !== "undefined" && selectedAccId
            ? localStorage.getItem(`ark_gaps_healed_v1_${selectedAccId}`) === "true"
            : true;
        activeImportRecovery = isRecoveryEnabled || !isAccountHealed;

        let currentPrivateId = null;

        if (typeof window !== "undefined" && selectedAccId && !activeImportRecovery) {
            currentPrivateId = localStorage.getItem(`ark_banner_private_id_${selectedAccId}`) || null;
        }

        const currentProfile = get(accountStore.currentAccount);

        try {
            let targetServerUid = currentProfile.serverUid || currentPrivateId;
            let retryWithoutProfile = false;

            do {
                retryWithoutProfile = false;
                let stream;

                const lastPullsMap = getLastPullTimes(activeImportRecovery);

                if (isGlobalStatsEnabled) {
                    try {
                        stream = await fetchPostImport(token, serverCandidates, targetServerUid, activeImportRecovery, lastPullsMap);
                    } catch (err) {
                        if (err instanceof Error && err.message === "SERVICE_UNAVAILABLE") {
                            stream = await fetchGetImport(token, serverCandidates, lastPullsMap);
                        } else {
                            throw err;
                        }
                    }
                }
                else {
                    stream = await fetchGetImport(token, serverCandidates, lastPullsMap);
                }

                for await (const msg of stream) {
                    if (msg.type === "progress") {
                        const progressData = msg.data || {};
                        const bannerType = PullParser.normalizeBannerKey(progressData.type || "standard");
                        const count = Number(progressData.count || 0);
                        const newAddedCount = { ...(previewReport?.addedCount || {}) };

                        if (count > 0) {
                            newAddedCount[bannerType] = count;
                        }

                        const totalAdded = Object.values(newAddedCount).reduce((sum, c) => sum + c, 0);

                        previewReport = {
                            status: "loading",
                            ...(previewReport || {}),
                            addedCount: newAddedCount,
                            totalAdded
                        };
                    }
                    else if (msg.type === "complete") {
                        await handleImportComplete(
                            msg.data,
                            { value: isUrlInput ? rawInput : token, isUrl: isUrlInput },
                            await currentProfile.getPublicServerUid()
                        );
                    }
                    else if (msg.type === "error") {
                        if (msg.message && msg.message.includes("Profile not found") && targetServerUid) {
                            currentProfile.update({ uid: null, publicServerUid: null });
                            if (typeof window !== "undefined" && selectedAccId) {
                                localStorage.removeItem(`ark_banner_private_id_${selectedAccId}`);
                                localStorage.removeItem(`ark_banner_public_id_${selectedAccId}`);
                            }
                            targetServerUid = null;
                            previewReport = {
                                status: "loading",
                                totalAdded: 0,
                                addedCount: {}
                            };
                            retryWithoutProfile = true;
                            break;
                        }

                        errorMsg = mapBackendError(msg.message);
                        previewReport = null;
                        isLoading = false;

                        return;
                    }
                }
            } while (retryWithoutProfile);
        } catch (err) {
            console.error("Import Error:", err);
            errorMsg = mapStreamCatchError(err);
            previewReport = null;
            pendingData = null;
        } finally {
            isLoading = false;
        }
    }

    async function handleImportComplete(data, saveSource, currentPublicId) {
        if (!data)
            return;

        signedSyncToken = data.token ?? null;

        const currentProfile = get(accountStore.currentAccount);
        const backendServerId = data.serverId || selectedServer || "3";
        importedServerId = backendServerId;
        if (backendServerId === "2" || backendServerId === "3") {
            selectedServer = backendServerId;
        }

        if (isSaveTokenEnabled && tokenName.trim() && saveSource?.value) {
            saveTokenToStorage(tokenName.trim(), saveSource.value, backendServerId, saveSource.isUrl);
        }

        const pullsObj = data.pulls || {};
        const rawList = Array.isArray(data.list)
            ? data.list
            : Object.entries(pullsObj).flatMap(([bannerKey, items]) => {
                if (!Array.isArray(items)) return [];
                return items.map((item) => ({
                    ...item,
                    poolId: item.poolId || bannerKey,
                    bannerId: (bannerKey === "Weapon" || bannerKey === "weapon" || bannerKey === "weap-rerun" || bannerKey === "weap-special" || bannerKey === "weap-standard")
                        ? (item.bannerId || item.poolId)
                        : (bannerKey || item.bannerId || item.poolId)
                }));
            });

        const cleanPulls = PullParser.parseGachaLog(rawList);

        const report = await pullData.smartImport(
            cleanPulls,
            backendServerId,
            false,
            activeImportRecovery
        );

        if (report?.status === "up_to_date" && (backendServerId === "2" || backendServerId === "3")) {
            if (currentProfile && currentProfile.serverId !== backendServerId) {
                currentProfile.update({ serverId: backendServerId });
            }
            if (typeof window !== "undefined") {
                localStorage.setItem("ark_server_id", backendServerId);
            }
        }

        if (isGlobalStatsEnabled && data.profileId !== undefined) {
            if (data.profileId === null) {
                warningMsg = currentProfile.serverUid !== null
                    ? $t("import.warning_sync_creation")
                    : $t("import.warning_sync_write_on_local");
            }
        }

        pendingData = cleanPulls;
        previewReport = report;
    }

    async function confirmSave() {
        if (!pendingData)
            return;

        isLoading = true;

        try {
            let selectedId = get(accountStore.selectedId);
            let currentAcc = get(accountStore.currentAccount);

            const serverId = importedServerId || currentAcc?.serverId || selectedServer || "3";

            if (signedSyncToken) {
                try {
                    const syncData = await fetchSyncPulls(signedSyncToken, true);
                    const profileData = syncData.profile;

                    if (profileData?.privateId) {
                        try {
                            currentAcc.update({
                                uid: profileData.privateId,
                                publicServerUid: profileData.publicId,
                                serverId: serverId
                            });
                        } catch (updateErr) {
                            console.warn("Could not bind profile to current account:", updateErr);
                        }

                        if (typeof window !== "undefined") {
                            localStorage.setItem(`ark_banner_private_id_${currentAcc.id}`, profileData.privateId);

                            if (profileData.publicId) {
                                localStorage.setItem(`ark_banner_public_id_${currentAcc.id}`, profileData.publicId);
                            }
                        }
                    } else if (importedServerId && currentAcc && currentAcc.serverId !== serverId) {
                        currentAcc.update({ serverId });
                    }
                } catch (e) {
                    console.error("Sync import failed:", e);
                    if (importedServerId && currentAcc && currentAcc.serverId !== serverId) {
                        currentAcc.update({ serverId });
                    }
                }
            } else if (importedServerId && currentAcc && currentAcc.serverId !== serverId) {
                currentAcc.update({ serverId });
            }

            await pullData.smartImport(
                pendingData,
                serverId,
                true,
                activeImportRecovery
            );

            if (typeof window !== "undefined") {
                if (serverId === "2" || serverId === "3") {
                    localStorage.setItem("ark_server_id", serverId);
                }
                if (selectedId) {
                    localStorage.setItem(`ark_gaps_healed_v1_${selectedId}`, "true");
                }
            }

            goto("/records");
        } catch (err) {
            console.error(err);
            errorMsg = mapStreamCatchError(err);
            isLoading = false;
        }
    }

    $: if (platformTab) {
        selectedFileName = "";
        lastParsedPulls = null;
        pendingData = null;
        previewReport = null;
        importedServerId = null;
        errorMsg = "";
        toolsDevJsonInput = "";
        endfieldTrackerJsonInput = "";
    }

    async function runSmartImportPreview(pullsMapped) {
        isLoading = true;
        importedServerId = null;
        activeImportRecovery = isRecoveryEnabled;
        try {
            const accounts = get(accountStore.accounts) || [];
            const selectedId = get(accountStore.selectedId);
            const currentAcc = accounts.find((a) => a.id === selectedId);
            const sId = currentAcc?.serverId || "3";

            const report = await pullData.smartImport(
                pullsMapped,
                sId,
                false,
                activeImportRecovery,
            );

            pendingData = pullsMapped;
            previewReport = report;
        } catch (err) {
            console.error("Import Error:", err);
            errorMsg = mapStreamCatchError(err);
        } finally {
            isLoading = false;
        }
    }

    function mapFileImportError(err, platform) {
        const msg = err?.message || "";
        if (msg === "PROTORIG_PARSE_ERROR") return $t("import.protorig_parse_error");
        if (msg === "PROTORIG_NO_PULLS_ERROR") return $t("import.protorig_no_pulls_error");
        if (msg === "TRACKMYPULLS_PARSE_ERROR") return $t("import.trackmypulls_parse_error");
        if (msg === "TRACKMYPULLS_NO_PULLS_ERROR") return $t("import.trackmypulls_no_pulls_error");
        if (msg === "ENDMIN_DECOMPRESS_ERROR") return $t("import.endmin_decompress_error");
        if (msg === "ENDMIN_NO_PROFILES_ERROR") return $t("import.endmin_no_profiles_error");
        if (msg === "ENDMIN_NO_PULLS_ERROR") return $t("import.endmin_no_pulls_error");
        if (msg === "TOOLSDEV_EMPTY_ERROR") return $t("import.endmin_no_pulls_error");
        if (msg === "TOOLSDEV_PARSE_ERROR") return $t("import.error_format");
        if (platform === "endfieldtracker") return $t("import.error_format");
        if (platform === "protorig") return $t("import.protorig_parse_error");
        if (platform === "trackmypulls") return $t("import.trackmypulls_parse_error");
        if (platform === "endmin") return $t("import.endmin_unknown_error");
        if (msg) return msg;

        return $t("import.error_unknown");
    }

    async function processFile(file) {
        if (!file) return;
        errorMsg = "";
        isInputError = false;
        selectedFileName = file.name;
        isLoading = true;
        previewReport = null;
        pendingData = null;

        const reader = new FileReader();
        reader.onload = async (event) => {
            try {
                const fileContent = event.target.result;
                if (platformTab === "protorig") {
                    lastParsedPulls = PullParser.parseProtorigBackup(fileContent);
                } else if (platformTab === "trackmypulls") {
                    lastParsedPulls = PullParser.parseTrackMyPullsBackup(fileContent);
                } else {
                    lastParsedPulls = PullParser.parseEndminBackup(fileContent);
                }
            } catch (err) {
                console.error("Error processing backup file:", err);
                errorMsg = mapFileImportError(err, platformTab);
            } finally {
                isLoading = false;
            }
        };

        reader.onerror = () => {
            errorMsg = platformTab === "protorig"
                ? $t("import.protorig_parse_error")
                : platformTab === "trackmypulls"
                ? $t("import.trackmypulls_read_error")
                : $t("import.endmin_read_error");
            isLoading = false;
        };

        reader.readAsText(file);
    }

    async function handleToolsDevImport() {
        errorMsg = "";
        isInputError = false;
        if (!toolsDevJsonInput.trim()) {
            errorMsg = $t("import.error_empty");
            isInputError = true;
            return;
        }

        isLoading = true;
        previewReport = null;
        pendingData = null;

        try {
            lastParsedPulls = PullParser.parseToolsDevJson(toolsDevJsonInput);
        } catch (err) {
            console.error("Error processing endfieldtools.dev data:", err);
            errorMsg = mapFileImportError(err, "toolsdev");
        } finally {
            isLoading = false;
        }
    }

    async function handleEndfieldTrackerImport() {
        errorMsg = "";
        isInputError = false;
        if (!endfieldTrackerJsonInput.trim()) {
            errorMsg = $t("import.error_empty");
            isInputError = true;
            return;
        }

        isLoading = true;
        previewReport = null;
        pendingData = null;

        try {
            lastParsedPulls = PullParser.parseEndfieldTrackerJson(endfieldTrackerJsonInput);
        } catch (err) {
            console.error("Error processing endfieldtracker.com data:", err);
            errorMsg = mapFileImportError(err, "endfieldtracker");
        } finally {
            isLoading = false;
        }
    }

    function getBannerName(bannerId) {
        const norm = PullParser.normalizeBannerKey(bannerId);
        const bannersKey = `banners.${norm}`;
        const bannersTrans = $t(bannersKey);

        if (bannersTrans !== bannersKey) {
            return bannersTrans;
        }

        const typesKey = `bannerTypes.${norm}`;
        const typesTrans = $t(typesKey);

        if (typesTrans !== typesKey) {
            return typesTrans;
        }

        return norm;
    }

    $: if (lastParsedPulls
        && (platformTab === "endmin"
            || platformTab === "toolsdev"
            || platformTab === "endfieldtracker"
            || platformTab === "protorig"
            || platformTab === "trackmypulls"
        )
        && isRecoveryEnabled !== undefined
    ) {
        runSmartImportPreview(lastParsedPulls);
    }
    let tabsContainer;

    function scrollToTab(tabId) {
        if (!tabsContainer) return;
        const safeId = typeof CSS !== "undefined" && CSS.escape ? CSS.escape(tabId) : tabId;
        scrollHorizontalPeek(tabsContainer, `[data-tab-id="${safeId}"]`);
    }
</script>

<svelte:head>
    <title>{$t("import.title")} - {$t("pages.records")} - Goyfield</title>
    <meta name="description" content={$t("seo.descriptions.import")} />
    <meta property="og:title" content={`${$t("import.title")} - ${$t("pages.records")} - Goyfield`} />
    <meta property="og:description" content={$t("seo.descriptions.import")} />
</svelte:head>

<div class="max-w-[1600px] justify-start">
    <div class="flex items-center gap-4 mb-8">
        <Button
            variant="roundSmall"
            color="white"
            onClick={() => goto("/records")}
        >
            <Icon name="arrowLeft" class="w-5 h-5" />
        </Button>
        <h1
            class="font-sdk text-5xl tracking-wide text-[#21272C] dark:text-[#FDFDFD] flex items-center gap-3"
        >
            {$t("import.title")}
        </h1>
    </div>

    <div
        class="bg-white p-5 md:p-12 rounded-xl dark:bg-[#383838] dark:border-[#444444] shadow-sm border border-gray-100 relative min-h-[400px]"
    >
        <div
            class="bg-white dark:bg-[#343434] border border-gray-200 dark:border-[#444444] rounded-xl p-4 mb-3 shadow-sm"
        >
            <div class="flex items-start gap-3">
                <div class="mt-0.5 text-[#FACC15] shrink-0">
                    <Icon name="info" class="w-5 h-5" />
                </div>
                <div class="flex-1">
                    <h3
                        class="text-gray-800 dark:text-[#E0E0E0] font-bold text-base uppercase tracking-wider mb-4 border-b border-gray-100 dark:border-[#444] pb-2"
                    >
                        {$t("import.faq_security_title")}
                    </h3>

                    <div class="mb-3">
                        <h4
                            class="font-bold text-[#21272C] dark:text-[#FDFDFD] mb-1 text-sm"
                        >
                            {$t("import.faq_q1")}
                        </h4>
                        <p
                            class="text-sm text-gray-600 dark:text-[#B7B6B3] leading-relaxed"
                        >
                            {@html $t("import.faq_security_desc1")}
                        </p>
                    </div>

                    <div class="mb-3">
                        <h4
                            class="font-bold text-[#21272C] dark:text-[#FDFDFD] mb-1 text-sm"
                        >
                            {$t("import.faq_q2")}
                        </h4>
                        <p
                            class="text-sm text-gray-600 dark:text-[#B7B6B3] leading-relaxed"
                        >
                            {@html $t("import.faq_security_desc2")}
                        </p>
                    </div>

                    <div
                        class="mb-1 text-sm text-gray-500 dark:text-[#999] bg-gray-50 dark:bg-[#2C2C2C] border-l-2 border-[#FACC15] p-3 rounded-r-lg"
                    >
                        <span
                            class="font-bold text-gray-700 dark:text-[#E0E0E0]"
                            >{$t("import.note")}:</span
                        >
                        {@html $t("import.faq_security_desc3")}
                    </div>
                </div>
            </div>
        </div>
        <div class="w-full mb-4 mt-4 sm:mb-6 sm:mt-6 overflow-hidden">
            <div
                bind:this={tabsContainer}
                class="flex w-full overflow-x-auto no-scrollbar max-[719px]:bg-gray-100 max-[719px]:dark:bg-[#2b2b2b] max-[719px]:p-1 max-[719px]:rounded-xl max-[719px]:border max-[719px]:border-gray-200/50 max-[719px]:dark:border-gray-800/50 max-[719px]:gap-1 max-[719px]:items-center min-[720px]:border-b min-[720px]:border-gray-200 min-[720px]:dark:border-[#444444] min-[720px]:gap-0 min-[720px]:items-end min-[720px]:pb-1"
            >
                {#each [{ id: "pc-web", label: $t("import.tab_pc") }, { id: "pc2", label: $t("import.tab_pc2") }, { id: "pc3", label: $t("import.tab_pc3") }, { id: "pc-manual", label: $t("import.tab_pc_manual") }, { id: "android", label: $t("import.tab_android") }, { id: "ios", label: $t("import.tab_ios") }, { id: "endmin", label: "endmin.moe" }, { id: "toolsdev", label: "endfieldtools.dev" }, { id: "endfieldtracker", label: "endfieldtracker.com" }, { id: "protorig", label: "PROTORIG.app" }, { id: "trackmypulls", label: "trackmypulls.com" }] as tab}
                    <button
                        data-tab-id={tab.id}
                        class="font-bold transition-all whitespace-nowrap select-none
                            {platformTab === tab.id
                                ? 'text-[#21272C] dark:text-[#FDFDFD] max-[719px]:bg-white max-[719px]:dark:bg-[#383838] max-[719px]:shadow-sm max-[719px]:rounded-lg max-[719px]:px-4 max-[719px]:py-2 max-[719px]:text-xs min-[720px]:border-b-2 min-[720px]:border-[#FFE145] min-[720px]:px-6 min-[720px]:py-3 min-[720px]:text-sm'
                                : 'text-gray-400 dark:text-[#B7B6B3] hover:text-gray-600 max-[719px]:text-gray-500 max-[719px]:dark:text-[#B7B6B3] max-[719px]:px-4 max-[719px]:py-2 max-[719px]:text-xs min-[720px]:border-b-2 min-[720px]:border-transparent min-[720px]:hover:bg-gray-50 min-[720px]:hover:dark:bg-[#424242] min-[720px]:px-6 min-[720px]:py-3 min-[720px]:text-sm'}"
                        on:click={() => {
                            platformTab = tab.id;
                            scrollToTab(tab.id);
                        }}
                    >
                        {tab.label}
                    </button>
                {/each}
            </div>
        </div>

        <ImportInstructions {platformTab} />

        <div class="mb-6 {platformTab === 'ios' ? '' : 'pl-10'}">
            {#if platformTab === 'endmin'}
                <FileDropzone
                    accept=".endmin"
                    {selectedFileName}
                    filesLabel={$t("import.endmin_files_label")}
                    inputId="endmin-file-input"
                    on:select={(e) => processFile(e.detail)}
                />
            {:else if platformTab === 'toolsdev' || platformTab === 'endfieldtracker'}
                <div class="max-w-4xl mb-6 relative flex flex-col gap-3">
                    {#if platformTab === 'toolsdev'}
                        <textarea
                            bind:value={toolsDevJsonInput}
                            placeholder={$t("import.toolsdev_placeholder")}
                            class="w-full min-h-[160px] p-3 mb-3 bg-gray-50 dark:bg-[#343434] dark:border-[#444444] dark:text-[#E0E0E0] border border-gray-200 focus:bg-white focus:border-[#FFE145] focus:dark:border-[#FFE145] rounded-lg text-sm outline-none text-[#21272C] transition-colors font-mono resize-y"
                        ></textarea>
                    {:else}
                        <textarea
                            bind:value={endfieldTrackerJsonInput}
                            placeholder={$t("import.toolsdev_placeholder")}
                            class="w-full min-h-[160px] p-3 mb-3 bg-gray-50 dark:bg-[#343434] dark:border-[#444444] dark:text-[#E0E0E0] border border-gray-200 focus:bg-white focus:border-[#FFE145] focus:dark:border-[#FFE145] rounded-lg text-sm outline-none text-[#21272C] transition-colors font-mono resize-y"
                        ></textarea>
                    {/if}
                    <div
                        class="w-fit {isLoading
                            ? 'opacity-60 pointer-events-none cursor-not-allowed'
                            : ''}"
                    >
                        <Button
                            variant="yellow"
                            onClick={() => {
                                if (!isLoading) {
                                    if (platformTab === 'toolsdev') handleToolsDevImport();
                                    else handleEndfieldTrackerImport();
                                }
                            }}
                            disabled={isLoading}
                        >
                            <div
                                slot="icon"
                                class="text-gray-800 dark:text-gray-800"
                            >
                                {#if isLoading}
                                    <Icon
                                        name="loading"
                                        class="w-4 h-4 animate-spin"
                                    />
                                {:else}
                                    <Icon
                                        name="import"
                                        class="w-[30px] h-[30px]"
                                    />
                                {/if}
                            </div>
                            <span>
                                {isLoading
                                    ? $t("import.importing")
                                    : $t("page.importBtn")}
                            </span>
                        </Button>
                    </div>
                </div>
            {:else if platformTab === 'protorig'}
                <FileDropzone
                    accept=".json"
                    {selectedFileName}
                    filesLabel={$t("import.protorig_files_label")}
                    inputId="protorig-file-input"
                    on:select={(e) => processFile(e.detail)}
                />
            {:else if platformTab === 'trackmypulls'}
                <FileDropzone
                    accept=".json"
                    {selectedFileName}
                    filesLabel={$t("import.trackmypulls_files_label")}
                    inputId="trackmypulls-file-input"
                    on:select={(e) => processFile(e.detail)}
                />
            {:else}
                <div
                    class="flex items-end gap-0 border-b border-gray-200 dark:border-[#444444] w-full max-w-4xl mb-4"
                >
                    <button
                        class="px-6 py-3 text-sm font-bold transition-all relative border-b-2
                    {activeTab === 'new'
                                ? 'text-[#21272C] dark:text-[#FDFDFD] border-[#FFE145]'
                                : 'text-gray-400 hover:text-gray-600 hover:dark:bg-[#424242] dark:text-[#B7B6B3] border-transparent hover:bg-gray-50'}"
                            on:click={() => (activeTab = "new")}
                        >
                            {$t("import.tab_new")}
                        </button>
                        <button
                            class="px-6 py-3 text-sm font-bold transition-all relative flex items-center gap-2 border-b-2
                    {activeTab === 'saved'
                                ? 'text-[#21272C] border-[#FFE145] dark:text-[#FDFDFD]'
                                : 'text-gray-400 hover:text-gray-600 hover:dark:bg-[#424242] dark:text-[#B7B6B3] border-transparent hover:bg-gray-50'}"
                            on:click={() => (activeTab = "saved")}
                        >
                            {$t("import.tab_saved")}
                            {#if savedTokens.length > 0}
                                <span
                                    class="bg-gray-100 text-gray-600 text-[10px] px-1.5 py-0.5 rounded-full leading-none"
                                    >{savedTokens.length}</span
                                >
                            {/if}
                        </button>
                    </div>

                    {#if activeTab === "new"}
                        <div class="max-w-4xl mb-6 relative group">
                            {#if platformTab !== "endmin" && platformTab !== "toolsdev" && platformTab !== "protorig"}
                                <div
                                    class="flex gap-2 mb-3 p-1 bg-gray-100 dark:bg-[#2C2C2C] rounded-lg w-fit transition-all"
                                >
                                    <button
                                        class="px-4 py-1.5 text-sm font-bold rounded-md transition-colors {selectedServer ===
                                        '3'
                                            ? 'bg-white dark:bg-[#444] text-[#21272C] dark:text-white shadow-sm'
                                            : 'text-gray-500 hover:text-gray-700 dark:text-gray-400'}"
                                        on:click={() =>
                                            handleServerChange("3")}
                                    >
                                        Americas / Europe
                                    </button>
                                    <button
                                        class="px-4 py-1.5 text-sm font-bold rounded-md transition-colors {selectedServer ===
                                        '2'
                                            ? 'bg-white dark:bg-[#444] text-[#21272C] dark:text-white shadow-sm'
                                            : 'text-gray-500 hover:text-gray-700 dark:text-gray-400'}"
                                        on:click={() =>
                                            handleServerChange("2")}
                                    >
                                        Asia
                                    </button>
                                </div>
                            {/if}

                        <div class="relative">
                            <input
                                type={isTokenPlatform && !showToken ? "password" : "text"}
                                value={urlInput}
                                on:input={handleInputProcessing}
                                placeholder={isTokenPlatform
                                    ? $t("import.placeholder_token")
                                    : $t("import.placeholder_url")}
                                class="w-full p-4 {isTokenPlatform ? 'pr-16' : 'pr-12'} bg-gray-50 border-2 border-gray-100 dark:bg-[#343434] dark:border-[#444444] dark:text-[#E0E0E0] focus:bg-white focus:border-[#FFE145] focus:dark:border-[#FFE145] rounded-md outline-none transition-all font-mono text-xs md:text-sm text-gray-700 placeholder-gray-400
                                        {isInputError && errorMsg !== $t('import.error_token_name')
                                            ? '!border-red-500 bg-red-50'
                                            : ''}"
                                />

                                {#if isTokenPlatform}
                                    <div class="absolute right-3 top-1/2 -translate-y-1/2 flex items-center gap-2">
                                        {#if isInputValid === true}
                                            <Icon
                                                name="check"
                                                class="w-4 h-4 text-green-600 shrink-0"
                                            />
                                        {:else if isInputValid === false}
                                            <Icon
                                                name="close"
                                                class="w-4 h-4 text-red-500 shrink-0"
                                            />
                                        {/if}
                                        <button
                                            type="button"
                                            class="text-gray-400 dark:text-gray-400 hover:text-gray-600 dark:hover:text-white transition-colors flex items-center justify-center shrink-0"
                                            on:click={() => (showToken = !showToken)}
                                            aria-label="Toggle token visibility"
                                        >
                                            <Icon
                                                name={showToken ? "eyeOpen" : "eyeClosed"}
                                                class="w-5 h-5 fill-current"
                                            />
                                        </button>
                                    </div>
                                {:else}
                                    <div
                                        class="absolute right-4 top-1/2 -translate-y-1/2 flex items-center pointer-events-none"
                                    >
                                        {#if isInputValid === true}
                                            <Icon
                                                name="check"
                                                class="w-4 h-4 text-green-600"
                                            />
                                        {:else if isInputValid === false}
                                            <Icon
                                                name="close"
                                                class="w-4 h-4 text-red-500"
                                            />
                                        {:else}
                                            <div
                                                class="bg-gray-50/90 dark:bg-[#343434]/80 p-1 rounded-lg text-gray-300"
                                            >
                                                <Icon
                                                    name="link"
                                                    class="w-4 h-4"
                                                />
                                            </div>
                                        {/if}
                                    </div>
                                {/if}
                            </div>

                        {#if isInputError && errorMsg !== $t("import.error_token_name")}
                            <div
                                class="absolute -bottom-6 left-0 text-red-600 text-xs font-bold px-2 py-1 rounded animate-in fade-in slide-in-from-top-1"
                            >
                                {errorMsg}
                            </div>
                        {/if}
                    </div>
                {:else}
                    <SavedTokensList
                        {savedTokens}
                        on:select={(e) => selectToken(e.detail)}
                        on:delete={(e) => requestDeleteToken(e.detail)}
                    />
                {/if}
            {/if}

            <div class="flex flex-col gap-4 mt-2 max-w-4xl items-start">
                {#if activeTab === "new" && platformTab !== 'endmin' && platformTab !== 'toolsdev' && platformTab !== 'endfieldtracker' && platformTab !== 'protorig' && platformTab !== 'trackmypulls'}
                    <div
                        class="flex flex-col gap-2 transition-all w-full"
                    >
                        <Checkbox bind:checked={isSaveTokenEnabled} variant="yellow" align="start">
                            <div>
                                <span
                                    class="text-gray-600 dark:text-[#E0E0E0] group-hover:dark:text-[#FDFDFD] group-hover:text-black transition-colors cursor-pointer font-medium text-sm"
                                >
                                    {$t(
                                        platformTab === "android" ||
                                            platformTab === "pc-web" ||
                                            platformTab === "pc2" ||
                                            platformTab === "pc3"
                                            ? "import.save_label_token"
                                            : "import.save_label_url",
                                    )}
                                </span>
                                {#if isSaveTokenEnabled}
                                    <div
                                        class="text-gray-400 text-xs mt-1 max-w-md"
                                    >
                                        {$t(
                                            platformTab === "android" ||
                                                platformTab === "pc-web" ||
                                                platformTab === "pc2" ||
                                                platformTab === "pc3"
                                                ? "import.save_desc_token"
                                                : "import.save_desc_url",
                                        )}
                                    </div>
                                {/if}
                            </div>
                        </Checkbox>

                        {#if isSaveTokenEnabled}
                            <div class="pl-8 mb-1 relative">
                                <input
                                    type="text"
                                    bind:value={tokenName}
                                    placeholder={$t("import.token_name_placeholder")}
                                    class="w-full md:w-2/3 p-2.5 bg-gray-50 dark:bg-[#343434] dark:border-[#444444] dark:text-[#E0E0E0] border border-gray-200 focus:bg-white focus:border-[#FFE145] focus:dark:border-[#FFE145] rounded-md text-sm outline-none text-[#21272C] transition-all
            {isInputError && errorMsg === $t('import.error_token_name')
                ? '!border-red-500 bg-red-50'
                : ''}"
                                />

                                {#if isInputError && errorMsg === $t("import.error_token_name")}
                                    <div
                                        class="absolute -bottom-5 left-8 text-red-600 text-xs font-bold px-1 rounded animate-in fade-in slide-in-from-top-1"
                                    >
                                        {errorMsg}
                                    </div>
                                {/if}
                            </div>
                        {/if}
                    </div>
                {/if}

                {#if platformTab !== 'endmin' && platformTab !== 'toolsdev' && platformTab !== 'endfieldtracker' && platformTab !== 'protorig' && platformTab !== 'trackmypulls'}
                    <Checkbox bind:checked={isGlobalStatsEnabled} variant="yellow" align="center">
                        <span
                            class="text-gray-600 dark:text-[#E0E0E0] group-hover:text-black group-hover:dark:text-[#FDFDFD] transition-colors cursor-pointer font-medium text-sm"
                        >
                            {$t("import.enableGlobalStats")}
                        </span>
                    </Checkbox>
                {/if}

                <Checkbox bind:checked={isRecoveryEnabled} variant="red" align="center">
                    <span
                        class="text-gray-600 dark:text-[#E0E0E0] group-hover:text-black group-hover:dark:text-[#FDFDFD] transition-colors cursor-pointer font-medium text-sm flex items-center gap-1.5"
                    >
                        {$t("import.recoveryStats")}
                        <Tooltip text={$t("import.recoveryTooltip")}>
                            <span
                                class="text-gray-400 dark:text-gray-500 hover:text-gray-600 dark:hover:text-gray-400 mt-0.5 inline-flex items-center"
                            >
                                <Icon name="info" class="m-1 w-4 h-4" />
                            </span>
                        </Tooltip>
                    </span>
                </Checkbox>

                {#if platformTab !== 'endmin' && platformTab !== 'toolsdev' && platformTab !== 'endfieldtracker' && platformTab !== 'protorig' && platformTab !== 'trackmypulls'}
                    <div
                        class="w-fit mt-4 {isLoading
                            ? 'opacity-60 pointer-events-none cursor-not-allowed'
                            : ''}"
                    >
                        <Button
                            variant="yellow"
                            onClick={() => {
                                if (!isLoading) handleUrlImport();
                            }}
                            disabled={isLoading}
                        >
                            <div
                                slot="icon"
                                class="text-gray-800 dark:text-gray-800"
                            >
                                {#if isLoading}
                                    <Icon
                                        name="loading"
                                        class="w-4 h-4 animate-spin"
                                    />
                                {:else}
                                    <Icon
                                        name="import"
                                        class="w-[30px] h-[30px]"
                                    />
                                {/if}
                            </div>
                            <span>
                                {isLoading
                                    ? $t("import.importing")
                                    : $t("page.importBtn")}
                            </span>
                        </Button>
                    </div>
                {/if}
            </div>
        </div>

        {#if errorMsg && !isInputError}
            <div
                class="mt-5 p-4 bg-red-200 dark:text-red-300 text-red-600 dark:bg-[#902E2E] dark:border-[#444444] rounded-lg border border-red-100 flex items-center gap-2 animate-in fade-in slide-in-from-top-2"
            >
                <Icon name="error" class="w-5 h-5" />
                {errorMsg}
            </div>
        {/if}

        {#if warningMsg}
             <div
                class="mt-5 p-4 bg-amber-50 dark:bg-amber-800 text-amber-800 dark:text-amber-200 border border-amber-200/80 dark:border-amber-800/40 rounded-lg flex items-center gap-2.5 animate-in fade-in slide-in-from-top-2 text-sm font-medium"
            >
                <Icon
                    name="warning"
                    class="w-5 h-5 text-amber-500 shrink-0"
                />
                {warningMsg}
            </div>
        {/if}

        <ImportPreviewReport
            {previewReport}
            {isLoading}
            getBannerName={getBannerName}
            on:save={confirmSave}
        />
    </div>
</div>

<ConfirmationModal
    isOpen={isDeleteModalOpen}
    title={$t("import.delete_token_title")}
    description={$t("import.delete_confirm")}
    confirmText={$t("settings.account.delete")}
    isDestructive={true}
    on:confirm={confirmDeleteToken}
    on:close={cancelDeleteToken}
/>

<style>
    @media (max-width: 719px) {
        .no-scrollbar {
            scrollbar-width: none;
            -ms-overflow-style: none;
        }
        .no-scrollbar::-webkit-scrollbar {
            display: none;
        }
    }

    @media (min-width: 720px) {
        .no-scrollbar::-webkit-scrollbar {
            height: 5px;
        }
        .no-scrollbar::-webkit-scrollbar-track {
            background: transparent;
        }
        .no-scrollbar::-webkit-scrollbar-thumb {
            background: #d1d5db;
            border-radius: 9999px;
        }
        :global(.dark) .no-scrollbar::-webkit-scrollbar-thumb {
            background: #4b5563;
        }
        .no-scrollbar::-webkit-scrollbar-thumb:hover {
            background: #9ca3af;
        }
        :global(.dark) .no-scrollbar::-webkit-scrollbar-thumb:hover {
            background: #6b7280;
        }
    }
</style>
