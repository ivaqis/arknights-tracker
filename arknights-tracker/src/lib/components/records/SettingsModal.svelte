<script lang="ts">
  import Button from "$lib/components/Button.svelte";
  import Checkbox from "$lib/components/Checkbox.svelte";
  import Icon from "$lib/components/Icon.svelte";
  import MultiSelect from "$lib/components/MultiSelect.svelte";
  import ConfirmationModal from "$lib/components/modals/ConfirmationModal.svelte";
  import ManualPullsModal from "$lib/components/records/ManualPullsModal.svelte";
  import { accountStore } from "$lib/stores/accounts";
  import { banners } from "$lib/data/banners";
  import { t } from "$lib/i18n";
  import {
    recordsCardsOrder,
    recordsEnableDragDrop,
    recordsExcludedBanners,
    recordsExcludedBannerTypes,
    recordsMaxCols,
    recordsShowMonthlyChart,
    recordsShowRating,
    recordsShowTotalCost
  } from "$lib/stores/filterStore";
  import { addNotification } from "$lib/stores/index";
  import { currentUiLocale, normalizeLocale } from "$lib/stores/locale";
  import { pullData } from "$lib/stores/pulls";
  import { getWeaponCategory } from "$lib/utils/importUtils";
  import { onDestroy } from "svelte";

  export let isOpen = false;
  export let onClose: () => void;

  $: if (typeof document !== 'undefined') {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
      document.documentElement.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
      document.documentElement.style.overflow = '';
    }
  }

  onDestroy(() => {
    if (typeof document !== 'undefined') {
      document.body.style.overflow = '';
      document.documentElement.style.overflow = '';
    }
  });

  let fileInputExcel: HTMLInputElement | undefined;
  let isManualModalOpen = false;
  let showDeleteManualConfirm = false;

  const manualPullsStore = pullData.manual;
  const { currentAccount } = accountStore;

  $: manualPullsCount = Object.values($manualPullsStore || {}).reduce(
    (sum, cat) => sum + (Array.isArray(cat?.pulls) ? cat.pulls.length : 0),
    0
  );

  function openManualModal() {
    isManualModalOpen = true;
    onClose();
  }

  function confirmDeleteAllManual() {
    showDeleteManualConfirm = false;
    pullData.saveManualPulls({}, $currentAccount?.serverId || "3");
    addNotification("success", $t("page.recordsSettings.manualImport.deleteSuccess"));
  }

  function getDate(d: any) {
      if (!d) return 0;
      return new Date(d).getTime();
  }

  async function exportExcel() {
    const XLSX = await import("xlsx");
    let dataToExport: Record<string, any> = {};
    const unsubscribe = pullData.subscribe((value) => {
      dataToExport = value;
    });
    unsubscribe();

    const workbook = XLSX.utils.book_new();
    const usedBannersMap = new Map();

    const categories: Record<string, any[]> = {
        "special": [],
        "rerun": [],
        "standard": [],
        "weapon": [],
        "new_player": [],
        "joint": [],
        "other": []
    };

    for (const [storeKey, bannerData] of Object.entries(dataToExport)) {
        if (!bannerData.pulls || bannerData.pulls.length === 0) continue;

        let cat = 'other';
        const keyLower = storeKey.toLowerCase();
        
        if (keyLower.includes('new') || keyLower.includes('beginner')) cat = 'new_player';
        else if (keyLower.includes('rerun') && (keyLower.includes('weap') || keyLower.includes('wpn'))) cat = 'weapon';
        else if (keyLower.includes('rerun')) cat = 'rerun';
        else if (keyLower.includes('weap') || keyLower.includes('wepon') || keyLower.includes('constant')) cat = 'weapon';
        else if (keyLower.includes('joint')) cat = 'joint';
        else if (keyLower === 'standard' || keyLower.includes('standard')) cat = 'standard';
        else if (keyLower.includes('special') || keyLower.includes('event')) cat = 'special';
        const pulls = [...bannerData.pulls].sort((a: any, b: any) => new Date(a.time).getTime() - new Date(b.time).getTime());
        const bannerCounters: Record<string, number> = {};

        pulls.forEach((pull: any, index: number) => {
            const pullTime = new Date(pull.time).getTime();
            let foundBanner = banners.find(b => b.id === pull.rawPoolId);
            if (!foundBanner) {
                let searchType = null;
                if (cat === 'special') searchType = 'special';
                if (cat === 'rerun') searchType = 'rerun';
                if (cat === 'weapon') searchType = 'weapon';
                if (cat === 'new_player') searchType = 'new-player';
                if (cat === 'standard') searchType = 'standard';
                if (searchType) {
                    foundBanner = banners.find(b => {
                        const bType = (b.type || "").toLowerCase();
                        const isMatch = (searchType === 'weapon') 
                            ? (bType === 'weapon' || bType === 'weapon_rerun' || (b.id && (b.id.includes('weap') || b.id.includes('constant'))))
                            : (bType === searchType || (searchType === 'standard' && (bType === 'constant' || bType === 'standard')));
                        
                        if (!isMatch) return false;

                        const start = getDate(b.startTime);
                        const end = b.endTime ? getDate(b.endTime) : 4102444800000;
                        return pullTime >= (start - 7200000) && pullTime <= (end + 7200000);
                    });
                }
            }

            let bannerNameDisplay = storeKey; 
            let trackingId = storeKey; 
            if (foundBanner) {
                bannerNameDisplay = foundBanner.name || foundBanner.id;
                trackingId = foundBanner.id;

                if (!usedBannersMap.has(foundBanner.id)) {
                    usedBannersMap.set(foundBanner.id, foundBanner);
                }
            } else {
                const genericId = storeKey;
                if (!usedBannersMap.has(genericId)) {
                    usedBannersMap.set(genericId, { id: genericId, name: genericId, startTime: null, endTime: null });
                }
            }

            if (!bannerCounters[trackingId]) {
                bannerCounters[trackingId] = 0;
            }
            bannerCounters[trackingId]++;

            const row = {
                "Time": pull.time ? new Date(pull.time).toLocaleString("ru-RU") : "",
                "Banner": bannerNameDisplay,
                "Name": pull.name,
                "Rarity": pull.rarity,
                "Pity": pull.pity,
                "Roll": bannerCounters[trackingId],
                "Manual": pull.isManual ? "Yes" : ""
            };
            categories[cat].push(row);
        });
    }

    const catNames: Record<string, string> = {
        "special": "Special",
        "rerun": "Rerun",
        "standard": "Standard",
        "weapon": "Weapon",
        "new_player": "New Player",
        "joint": "Joint",
        "other": "Other"
    };

    Object.entries(categories).forEach(([key, rows]) => {
        if (rows.length === 0) return;
        const ws = XLSX.utils.json_to_sheet(rows);
        ws["!cols"] = [
            { wch: 18 }, 
            { wch: 22 }, 
            { wch: 13 }, 
            { wch: 6 },  
            { wch: 4 },  
            { wch: 6 },
            { wch: 8 }
        ];
        XLSX.utils.book_append_sheet(workbook, ws, catNames[key]);
    });

    const bannersArray = Array.from(usedBannersMap.values())
        .filter(b => {
            if (b.name === b.id && ['special', 'weapon', 'new-player', 'standard'].includes(b.id)) return false; 
            return true;
        })
        .map(b => ({
            "Banner Name": b.name,
            "ID": b.id,
            "Start Time": b.startTime ? new Date(b.startTime).toLocaleString("ru-RU") : "-",
            "End Time": b.endTime ? new Date(b.endTime).toLocaleString("ru-RU") : "-"
    }));
    
    bannersArray.sort((a, b) => {
        if (a["Start Time"] === "-") return 1;
        if (b["Start Time"] === "-") return -1;
        return 0; 
    });

    if (bannersArray.length > 0) {
        const wsBanners = XLSX.utils.json_to_sheet(bannersArray);
        wsBanners["!cols"] = [{ wch: 45 }, { wch: 25 }, { wch: 22 }, { wch: 22 }];
        XLSX.utils.book_append_sheet(workbook, wsBanners, "Banners List");
    }

    const infoData = [
        { "Property": "Site", "Value": "Goyfield.moe" },
        { "Property": "Export Date", "Value": new Date().toLocaleString("ru-RU") },
        { "Property": "Version", "Value": "1.3" },
    ];
    const wsInfo = XLSX.utils.json_to_sheet(infoData);
    wsInfo["!cols"] = [{ wch: 20 }, { wch: 50 }];
    XLSX.utils.book_append_sheet(workbook, wsInfo, "Info");

    XLSX.writeFile(workbook, `Goyfield_Export_${new Date().toISOString().slice(0,10)}.xlsx`);
  }

  function handleKeydown(event: KeyboardEvent) {
    if (isOpen && event.key === "Escape") onClose();
  }

  function generateId() {
    return 'import_' + Math.random().toString(36).substr(2, 9) + '_' + Date.now();
  }

  function parseLocaleDateStr(dateStr: any) {
    if (!dateStr) return new Date();
    if (dateStr instanceof Date) return dateStr;
    if (!isNaN(dateStr) && String(dateStr).length > 5) return new Date(Number(dateStr));

    try {
      const cleanStr = String(dateStr).replace(',', '').trim();
      const [datePart, timePart] = cleanStr.split(' ');
      
      const [day, month, year] = datePart.split('.').map(Number);
      const [hours, minutes, seconds] = timePart.split(':').map(Number);
      
      return new Date(year, month - 1, day, hours, minutes, seconds);
    } catch (e) {
      const fallback = new Date(dateStr);
      return isNaN(fallback.getTime()) ? new Date() : fallback;
    }
  }

  async function importExcel(event: Event) {
    const XLSX = await import("xlsx");
    const file = (event.target as HTMLInputElement | null)?.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (e) => {
      const result = e.target?.result;
      if (!result || typeof result === "string") return;
      const data = new Uint8Array(result);
      const workbook = XLSX.read(data, { type: 'array' });
      
      const bannerNameToIdMap = new Map<string, string>();
      if (workbook.SheetNames.includes("Banners List")) {
        const bannersSheet = workbook.Sheets["Banners List"];
        const bannersRows = XLSX.utils.sheet_to_json<Record<string, any>>(bannersSheet);
        bannersRows.forEach((row) => {
          if (row["Banner Name"] && row["ID"]) {
            bannerNameToIdMap.set(row["Banner Name"], row["ID"]);
          }
        });
      }

      const allPullsToImport: any[] = [];
      const manualPullsToImport: any[] = [];
      let msOffset = 0;

      const sheetMapping: Record<string, string> = {
        "Special": "special",
        "Rerun": "rerun",
        "Standard": "standard",
        "Weapon": "constant", 
        "New Player": "new-player",
        "Joint": "joint",
        "Other": "standard"
      };

      workbook.SheetNames.forEach((sheetName) => {
        const defaultBannerId = sheetMapping[sheetName];
        if (!defaultBannerId) return;

        const sheet = workbook.Sheets[sheetName];
        const rows = XLSX.utils.sheet_to_json<Record<string, any>>(sheet);
        
        rows.forEach((row) => {
          if (!row["Name"]) return;

          const bannerName = row["Banner"];
          const realId = bannerNameToIdMap.get(bannerName);
          
          let storeBannerId = defaultBannerId;
          if (defaultBannerId === 'constant' && realId) {
            storeBannerId = realId;
          }

          const baseDate = parseLocaleDateStr(row["Time"]);
          const uniqueTime = new Date(baseDate.getTime() + msOffset);
          msOffset++;

          const manualFlag = String(row["Manual"] ?? "").trim().toLowerCase();
          const sourceFlag = String(row["Source"] ?? "").trim().toLowerCase();
          const isManualRow = manualFlag === "yes" || manualFlag === "true" || manualFlag === "1" || sourceFlag === "manual";

          const record = {
            id: isManualRow ? `manual_${generateId()}` : generateId(),
            time: uniqueTime, 
            name: row["Name"],
            rarity: Number(row["Rarity"]),
            pity: Number(row["Pity"]) || 1,
            bannerId: storeBannerId,     
            rawPoolId: realId || defaultBannerId,
            ...(isManualRow ? { isManual: true } : {})
          };

          if (isManualRow) {
            manualPullsToImport.push(record);
          } else {
            allPullsToImport.push(record);
          }
        });
      });

      if (allPullsToImport.length > 0 || manualPullsToImport.length > 0) {
        try {
          const accountsData = JSON.parse(localStorage.getItem('ark_tracker_accounts') || '{}');
          const currentAccount = Object.values(accountsData).find((a: any) => a?.selected) as any;
          const serverId = currentAccount?.serverId || '3';

          let totalAdded = 0;
          if (allPullsToImport.length > 0) {
            const report = await pullData.smartImport(allPullsToImport, serverId, true);
            if (report) totalAdded += report.totalAdded;
          }
          if (manualPullsToImport.length > 0) {
            const manualReport = pullData.importManualPulls(manualPullsToImport, serverId);
            totalAdded += manualReport.totalAdded;
          }

          if (totalAdded > 0) {
            addNotification('success', $t('page.recordsSettings.importSuccess', { n: totalAdded }));
            setTimeout(() => {
              onClose();
            }, 2500);
          } else {
            addNotification('warning', $t('page.recordsSettings.importDuplicate'));
          }
        } catch (error) {
          console.error(error);
          addNotification('error', $t('page.recordsSettings.importError'));
        }
      } else {
        addNotification('error', $t('page.recordsSettings.importNoData'));
      }
    };
    reader.readAsArrayBuffer(file);
  }
  function triggerFileInput() {
    fileInputExcel?.click();
  }

  $: bannerTypeOptions = [
    { value: "special", label: $t("bannerTypes.special") },
    { value: "rerun", label: $t("bannerTypes.rerun") },
    { value: "standard", label: $t("bannerTypes.standard") },
    { value: "new-player", label: $t("bannerTypes.new-player") },
    { value: "weap-special", label: $t("bannerTypes.weapSpecial") },
    { value: "weap-rerun", label: $t("bannerTypes.weapRerun") },
    { value: "weap-standard", label: $t("bannerTypes.weapStandard") },
    { value: "joint", label: $t("bannerTypes.joint") }
  ];

  function formatBannerDate(dateStr: string, locale: string) {
    if (!dateStr) return "";
    const parsed = new Date(dateStr.replace(" ", "T"));
    if (isNaN(parsed.getTime())) return "";
    let loc = normalizeLocale(locale);
    try {
      return new Intl.DateTimeFormat(loc, {
        day: "2-digit",
        month: "2-digit",
        year: "2-digit"
      }).format(parsed);
    } catch (e) {
      const y = String(parsed.getFullYear()).slice(-2);
      const m = String(parsed.getMonth() + 1).padStart(2, '0');
      const d = String(parsed.getDate()).padStart(2, '0');
      return `${d}.${m}.${y}`;
    }
  }

  $: weaponBannerOptions = (() => {
    const ids = Object.keys($pullData).filter(key => {
      const cat = getWeaponCategory(key);
      return cat === 'weap-special' || cat === 'weap-standard' || cat === 'weapon_rerun' || cat === 'weap-rerun';
    });
    return ids.map(id => {
      const b = banners.find(x => x.id === id);
      const label = b ? ($t(`banners.${b.id}`) !== `banners.${b.id}` ? $t(`banners.${b.id}`) : b.name) : id;
      const startFormatted = b ? formatBannerDate(b.startTime, $currentUiLocale) : "";
      const endFormatted = b ? (b.endTime ? formatBannerDate(b.endTime, $currentUiLocale) : $t("permanent")) : "";
      const subLabel = startFormatted && endFormatted ? `${startFormatted} - ${endFormatted}` : "";
      return {
        value: id,
        label,
        subLabel,
        iconId: b?.miniIcon ? b.miniIcon.replace(/\.[^/.]+$/, "") : null
      };
    }).sort((a, b) => a.label.localeCompare(b.label));
  })();


</script>

<svelte:window on:keydown={handleKeydown} />

{#if isOpen}
  <div
    class="md:ml-[var(--sb-w)] fixed inset-0 bg-black/50 z-50 flex items-center justify-center backdrop-blur-sm transition-opacity overflow-y-auto p-4 md:p-10"
    on:click={onClose}
    on:keydown={(e) => (e.key === 'Enter' || e.key === ' ') && onClose()}
    role="button"
    tabindex="0"
  >
    <div
      class="bg-surface rounded-2xl p-8 w-[500px] max-w-[95vw] dark:border-[#444444] shadow-2xl transform transition-all scale-100 cursor-default flex flex-col my-auto relative overflow-visible"
      on:click|stopPropagation
      on:keydown|stopPropagation
      role="dialog"
      aria-modal="true"
      tabindex="-1"
    >

      <h2 class="text-2xl font-bold mb-6 text-primary font-sdk shrink-0">
        {$t("page.recordsSettings.settings")}
      </h2>

      <div class="space-y-6 flex-1">
        <div>
          <h3 class="text-xs font-bold text-gray-400 uppercase tracking-wider mb-2 font-sdk">
            Excel
          </h3>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              on:click={exportExcel}
              class="flex flex-col hover:bg-surface-hover items-center justify-center p-4 border border-line rounded-xl hover:bg-green-50 transition group bg-surface h-24 w-full"
            >
              <div class="mb-2 text-gray-400 group-hover:text-[#1D6F42] dark:text-[#E0E0E0] transition-colors">
                <Icon name="export" class="w-6 h-6" />
              </div>
              <div class="font-bold text-primary text-sm">
                {$t("page.recordsSettings.exportXLSX")}
              </div>
            </button>
            
            <input 
              type="file" 
              accept=".xlsx, .xls" 
              bind:this={fileInputExcel} 
              on:change={importExcel} 
              class="hidden" 
            />
            <button
              on:click={triggerFileInput}
              class="flex flex-col hover:bg-surface-hover items-center justify-center p-4 border border-line rounded-xl hover:bg-amber-50/50 transition group bg-surface h-24 w-full"
            >
              <div class="mb-2 text-gray-400 group-hover:text-[#1D6F42] dark:text-[#E0E0E0] transition-colors">
                <Icon name="import" class="w-6 h-6" />
              </div>
              <div class="font-bold text-primary text-sm">
                {$t("page.recordsSettings.importXLSX")}
              </div>
            </button>
          </div>
        </div>

        <hr class="border-line-subtle" />

        <div>
          {#if manualPullsCount > 0}
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                on:click={openManualModal}
                class="flex flex-col hover:bg-surface-hover items-center justify-center p-4 border border-line rounded-xl transition group bg-surface h-24 w-full"
              >
                <div class="mb-2 text-gray-400 group-hover:text-primary dark:text-[#E0E0E0] transition-colors">
                  <Icon name="pen" class="w-6 h-6" />
                </div>
                <div class="font-bold text-primary text-sm">
                  {$t("page.recordsSettings.manualEditPulls")}
                </div>
              </button>

              <button
                type="button"
                on:click={() => (showDeleteManualConfirm = true)}
                class="flex flex-col hover:bg-red-500/10 items-center justify-center p-4 border border-line hover:border-red-500/40 rounded-xl transition group bg-surface h-24 w-full"
              >
                <div class="mb-2 text-red-500/80 group-hover:text-red-500 transition-colors">
                  <Icon name="trash" class="w-6 h-6" />
                </div>
                <div class="font-bold text-red-600 dark:text-red-400 text-sm">
                  {$t("page.recordsSettings.manualDeletePulls")}
                </div>
              </button>
            </div>
          {:else}
            <button
              type="button"
              on:click={openManualModal}
              class="flex flex-col hover:bg-surface-hover items-center justify-center p-4 border border-line rounded-xl transition group bg-surface h-24 w-full"
            >
              <div class="mb-2 text-gray-400 group-hover:text-primary dark:text-[#E0E0E0] transition-colors">
                <Icon name="pen" class="w-6 h-6" />
              </div>
              <div class="font-bold text-primary text-sm">
                {$t("page.recordsSettings.manualAddPulls")}
              </div>
            </button>
          {/if}
        </div>

        <hr class="border-line-subtle" />

        <div>
          <h3 class="text-xs font-bold text-gray-400 uppercase tracking-wider mb-4 font-sdk">
            {$t("page.recordsSettings.historySettings")}
          </h3>
          <div class="space-y-4">
            
            <!-- Grid Max Columns -->
            <div>
              <div class="flex justify-between items-center mb-1.5">
                <span class="text-sm font-medium text-primary">
                  {$t("page.recordsSettings.maxCols")}
                </span>
                <span class="text-sm font-bold text-[#F9B90C] dark:text-[#FFE145] font-nums">
                  {$recordsMaxCols}
                </span>
              </div>
              <input
                type="range"
                min="3"
                max="10"
                step="1"
                bind:value={$recordsMaxCols}
                class="w-full h-2 bg-surface-hover rounded-lg appearance-none cursor-pointer accent-[#F9B90C] dark:accent-[#FFE145]"
              />
            </div>

            <!-- Banner Type Exclusions -->
            <div class="relative z-30">
              <div class="flex justify-between items-center mb-1.5">
                <span class="text-sm font-medium text-primary">
                  {$t("page.recordsSettings.bannerTypeExclusions")}
                </span>
                {#if $recordsExcludedBannerTypes.length > 0}
                  <button
                    type="button"
                    class="text-xs text-[#F9B90C] hover:text-[#e0a60a] dark:text-[#FFE145] dark:hover:text-[#fff] transition font-bold"
                    on:click={() => $recordsExcludedBannerTypes = []}
                  >
                    {$t("sort.reset")}
                  </button>
                {/if}
              </div>
              <MultiSelect
                options={bannerTypeOptions}
                bind:value={$recordsExcludedBannerTypes}
                placeholder={$t("page.recordsSettings.noneSelected")}
              />
            </div>

            <!-- Weapon Banner Exclusions -->
            <div class="relative z-20">
              <div class="flex justify-between items-center mb-1.5">
                <span class="text-sm font-medium text-primary">
                  {$t("page.recordsSettings.bannerExclusions")}
                </span>
                {#if $recordsExcludedBanners.length > 0}
                  <button
                    type="button"
                    class="text-xs text-[#F9B90C] hover:text-[#e0a60a] dark:text-[#FFE145] dark:hover:text-[#fff] transition font-bold"
                    on:click={() => $recordsExcludedBanners = []}
                  >
                    {$t("sort.reset")}
                  </button>
                {/if}
              </div>
              <MultiSelect
                options={weaponBannerOptions}
                bind:value={$recordsExcludedBanners}
                placeholder={$t("page.recordsSettings.noneSelected")}
              />
            </div>

            <!-- Section Checkboxes -->
            <div class="space-y-3 pt-2">
              <Checkbox
                variant="yellow"
                align="center"
                bind:checked={$recordsShowMonthlyChart}
              >
                <span class="text-sm font-medium dark:text-[#E0E0E0]">
                  {$t("page.recordsSettings.showMonthlyChart")}
                </span>
              </Checkbox>

              <Checkbox
                variant="yellow"
                align="center"
                bind:checked={$recordsShowRating}
              >
                <span class="text-sm font-medium dark:text-[#E0E0E0]">
                  {$t("page.recordsSettings.showRating")}
                </span>
              </Checkbox>

              <Checkbox
                variant="yellow"
                align="center"
                bind:checked={$recordsShowTotalCost}
              >
                <span class="text-sm font-medium dark:text-[#E0E0E0]">
                  {$t("page.recordsSettings.showTotalCost")}
                </span>
              </Checkbox>

              <hr class="border-line-subtle my-2" />

              <Checkbox
                variant="yellow"
                align="center"
                bind:checked={$recordsEnableDragDrop}
              >
                <span class="text-sm font-medium dark:text-[#E0E0E0]">
                  {$t("page.recordsSettings.dragMode")}
                </span>
              </Checkbox>

              {#if $recordsCardsOrder && $recordsCardsOrder.length > 0}
                <div class="pl-8 flex justify-start">
                  <button
                    type="button"
                    class="text-xs text-[#F9B90C] hover:text-[#e0a60a] dark:text-[#FFE145] dark:hover:text-[#fff] transition font-bold"
                    on:click={() => $recordsCardsOrder = []}
                  >
                    {$t("page.recordsSettings.resetLayout")}
                  </button>
                </div>
              {/if}
            </div>

          </div>
        </div>
      </div>

      <div class="mt-8 flex justify-end shrink-0">
        <div class="w-auto">
          <Button variant="round" color="white" onClick={onClose}>
            {$t("page.recordsSettings.close")}
          </Button>
        </div>
      </div>
    </div>
  </div>
{/if}

<ManualPullsModal
  isOpen={isManualModalOpen}
  onClose={() => (isManualModalOpen = false)}
/>

<ConfirmationModal
  isOpen={showDeleteManualConfirm}
  title={$t("page.recordsSettings.manualImport.confirmDeleteAllTitle")}
  description={$t("page.recordsSettings.manualImport.confirmDeleteAllDesc", { n: manualPullsCount })}
  confirmText={$t("page.recordsSettings.manualImport.deleteAll")}
  isDestructive={true}
  on:confirm={confirmDeleteAllManual}
  on:close={() => (showDeleteManualConfirm = false)}
/>