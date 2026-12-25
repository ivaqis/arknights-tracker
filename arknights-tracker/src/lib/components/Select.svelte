<script lang="ts">
  import { createEventDispatcher } from 'svelte';
  import { slide } from 'svelte/transition';
  import { clickOutside } from "$lib/actions/clickOutside";

  import Image from "$lib/components/Image.svelte";
  import Icon from "$lib/components/Icon.svelte";

  export let options: any[] = [];
  export let value: any = "";
  export let placeholder = "Select option";
  export let variant = "black";
  export let iconVariant = "banner-mini";
  export let iconFit = "";
  export let iconBorder: boolean | null = null;
  export let className = "";

  $: isContain = iconFit ? iconFit === 'contain' : iconVariant === 'monument-icon';
  $: hasBorder = iconBorder !== null ? iconBorder : iconVariant !== 'monument-icon';

  const dispatch = createEventDispatcher();
  let isOpen = false;

  const themes: Record<string, any> = {
    black: {
      button: "select-dark-btn bg-[#363636] border-[#363636] text-white hover:bg-[#404040]",
      dropdown: "select-dark-dd bg-[#363636] border-[#454545] text-white",
      optionActive: "select-dark-active bg-[#505050] text-white",
      optionHover: "select-dark-opt text-white hover:bg-[#404040]",
      subLabel: "text-gray-300",
      topoOpacity: "opacity-25"
    },
    white: {
      button: "bg-white border-gray-200 text-[#21272C] hover:border-gray-300",
      dropdown: "bg-white border-gray-100 text-[#21272C]",
      optionActive: "bg-gray-100",
      optionHover: "text-[#21272C] hover:bg-gray-50",
      subLabel: "text-gray-500",
      topoOpacity: "opacity-30"
    },
    yellow: {
      button: "bg-[#FFE145] border-[#FFE145] text-black hover:bg-[#ebd03f]",
      dropdown: "bg-[#FFE145] border-[#ebd03f] text-black",
      optionActive: "bg-black/10 text-black",
      optionHover: "text-black hover:bg-black/5",
      subLabel: "text-black/60",
      topoOpacity: "opacity-20"
    },
    gray: {
      button: "select-dark-btn bg-[#404040] border-[#404040] text-white hover:bg-[#3f3f3f]",
      dropdown: "select-dark-dd bg-[#3A3A3A] border-[#404040] text-white",
      optionActive: "select-dark-active bg-[#404040] text-white",
      optionHover: "select-dark-opt text-white hover:bg-[#404040]",
      subLabel: "text-white/60",
      topoOpacity: "opacity-20"
    }
  };

  $: theme = themes[variant] || themes.black;

  $: selectedOption = options.find(o => o.value === value);
  $: selectedLabel = selectedOption?.label || placeholder;

  function toggle() {
    isOpen = !isOpen;
  }

  function select(option: any) {
    value = option.value;
    isOpen = false;
    dispatch('change', option.value);
  }

  const topoPattern = `
    <svg class="h-full w-auto dark:opacity-[0.4]" viewBox="0 0 135 53" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path d="M100.984 52.3594L105.451 43.1613L112.151 40.6062L114.943 38.0512L119.968 36.0072L123.318 33.9631L134.484 27.8311M92.3392 52.3594L100.01 41.332L101.654 37.6562L104.942 35.5558L108.777 32.4051L110.969 29.2544L115.352 28.7293L117.544 26.6288L121.38 25.5786L124.667 22.4279L131.242 15.0764M80.4521 52.3594C81.0067 52.3594 84.3339 45.1141 84.8885 44.5966C85.443 44.0791 88.2157 42.009 88.7702 42.009C89.2139 42.009 91.1733 40.9739 92.0975 40.4564V34.7637L95.4247 31.141L100.97 26.4834L103.743 23.3782L105.961 19.7556L109.288 16.133L113.17 12.5103L115.943 8.37016L118.715 5.26504H122.597M72.8876 52.3594L76.7721 41.4268L77.8819 34.659L80.1016 31.5353L85.096 29.4529L90.6452 25.2881L95.6396 21.6439L100.634 17.4791V14.3555L103.963 12.7937L107.293 10.1907L109.513 7.06711L113.952 1.34051M66.4037 52.3594L70.2972 40.3856L70.8534 32.5765L76.4156 28.9323L82.5339 23.2057L88.0961 19.5615L89.7647 14.8761L94.2145 12.7937L99.7766 7.58772L104.226 1.34051M58.8392 51.3782L63.8451 39.01V32.8259L74.4132 23.0344L78.8629 17.3657L83.8689 13.7583L88.3186 10.6662L93.8807 6.54348L96.6618 1.9054V0.359375M51.2747 51.3782V43.7194L55.5973 38.1029L56.1376 32.997L59.3795 28.9123L63.1618 25.3382L67.4844 21.7641L71.2666 19.7217L73.4279 17.1688L78.8312 13.0841L80.4521 11.0417L81.5328 8.48876C82.0731 7.80797 83.2618 6.4464 83.6941 6.4464C84.1263 6.4464 85.6752 5.42522 86.3957 4.91463L88.0166 1.34051M39.3876 51.3782L41.6377 46.7829L44.4504 42.1876L46.7005 38.1029L47.8255 34.5288L51.2007 31.4653L53.4508 27.8911L55.7009 24.8276L57.3885 20.2323L60.2011 18.1899L64.1388 16.1476L65.8264 14.1052L69.7641 11.5523L72.0142 10.0205L75.3894 5.93581L79.3271 2.87227L80.4521 1.34051M0.484375 39.4464C1.40523 43.0945 4.35195 50.1822 8.77203 49.3484C13.1921 48.5145 17.2439 45.5266 18.7172 44.1368L22.0323 39.4464L25.8999 42.5733C26.8207 43.4419 29.2149 44.7622 31.425 43.0945C34.1875 41.0098 35.845 39.9675 35.845 39.4464C35.845 39.0294 38.4234 36.1457 39.7126 34.7559L43.0277 31.1078L44.6852 29.0232L46.8952 25.8962V21.2058L52.4203 17.0365C53.157 16.3416 54.7409 14.9518 55.1829 14.9518C55.6249 14.9518 58.6821 13.5621 60.1555 12.8672L62.918 9.74025L64.5756 8.17677L70.1007 5.57097L71.7582 2.96517L73.9682 1.92285V0.359375M46.9521 14.0952C47.8428 13.6726 49.55 11.1015 50.2923 9.86881L54.7459 7.2273L58.086 5.64239L60.8695 4.58579L65.3231 0.359375" stroke="url(#paint0_linear_1342_85130)"/>
      <defs>
      <linearGradient id="paint0_linear_1342_85130" x1="2.48438" y1="26.3594" x2="134.484" y2="26.3594" gradientUnits="userSpaceOnUse">
      <stop stop-color="#D6D6D6" stop-opacity="0.83"/>
      <stop offset="1" stop-color="#D1D1D1"/>
      </linearGradient>
      </defs>
    </svg>
  `;
</script>

<div class="relative {className}" use:clickOutside={() => isOpen = false}>
  <button
    on:click={toggle}
    title={selectedLabel}
    class="
      relative w-full h-14 px-4 flex items-center justify-between
      border transition-colors duration-200 group rounded-md
      {theme.button}
    "
  >
    <div 
        class="
          absolute right-0 top-0 h-full z-0 pointer-events-none overflow-hidden rounded-r-md mask-linear-fade
          {theme.topoOpacity}
        "
    >
        {@html topoPattern}
    </div>

    <div class="relative z-10 flex-1 min-w-0 pr-3 flex items-center gap-3 text-left text-inherit">
      {#if selectedOption?.iconId}
         <div class="flex-shrink-0 flex items-center justify-center {isContain ? 'w-8 h-10' : 'w-12 h-8 rounded-sm overflow-hidden'} {hasBorder ? 'border border-white/10 shadow-sm' : ''}">
             <Image
                id={selectedOption.iconId}
                variant={iconVariant} 
                size="100%" 
                className="w-full h-full {isContain ? 'object-contain' : 'object-cover'}"
                alt={selectedLabel}
             />
         </div>
      {/if}
      {#if selectedOption?.subLabel}
        <div class="flex flex-col min-w-0 flex-1 leading-none py-0.5">
          <span class="truncate w-full leading-tight sm:text-lg">{selectedLabel}</span>
          <span class="text-xs font-mono tracking-tight mt-0.5 opacity-60 truncate w-full {theme.subLabel}">
            {selectedOption.subLabel}
          </span>
        </div>
      {:else}
        <span class="truncate w-full sm:text-lg">{selectedLabel}</span>
      {/if}
    </div>

    <div class="relative z-10 shrink-0 transition-transform duration-300 {isOpen ? 'rotate-180' : ''}">
      <Icon name="arrowDown" class="w-3.5 h-3.5" />
    </div>
    
  </button>

  {#if isOpen}
    <div 
      transition:slide={{ duration: 200 }}
      class="
        absolute left-0 right-0 top-full mt-1 z-50 
        shadow-xl border overflow-hidden rounded-md
        {theme.dropdown}
      "
    >
      <ul class="max-h-60 overflow-y-auto overflow-x-hidden custom-scrollbar">
        {#each options as option}
          <li>
            <button
              on:click={() => select(option)}
              title={option.label}
              class="
                w-full text-left px-4 py-2.5 text-sm font-medium transition-colors flex items-center gap-3 text-inherit
                {value === option.value ? theme.optionActive : theme.optionHover}
              "
            >
              {#if option.iconId}
                 <div class="flex-shrink-0 flex items-center justify-center {isContain ? 'w-6 h-7' : 'w-10 h-6 rounded-sm overflow-hidden'} {hasBorder ? 'border border-white/10 shadow-sm' : ''}">
                     <Image
                        id={option.iconId}
                        variant={iconVariant} 
                        size="100%" 
                        className="w-full h-full {isContain ? 'object-contain' : 'object-cover'}"
                        alt={option.label}
                     />
                 </div>
              {/if}
              {#if option.subLabel}
                <div class="flex flex-col min-w-0 flex-1 leading-normal py-0.5">
                  <span class="whitespace-normal break-words leading-tight">{option.label}</span>
                  <span class="text-[11px] font-mono tracking-tight mt-1 opacity-60 {theme.subLabel}">
                    {option.subLabel}
                  </span>
                </div>
              {:else}
                <span class="whitespace-normal break-words flex-1 leading-tight">{option.label}</span>
              {/if}
            </button>
          </li>
        {/each}
      </ul>
    </div>
  {/if}
</div>

<style>
  .mask-linear-fade {
    -webkit-mask-image: linear-gradient(to right, transparent, black);
    mask-image: linear-gradient(to right, transparent, black);
  }
  :global(.oled) .select-dark-btn {
    background-color: #121212;
    border-color: #242424;
  }
  :global(.oled) .select-dark-btn:hover {
    background-color: #1c1c1c;
  }
  :global(.oled) .select-dark-dd {
    background-color: #121212;
    border-color: #242424;
  }
  :global(.oled) .select-dark-active {
    background-color: #262626;
  }
  :global(.oled) .select-dark-opt:hover {
    background-color: #1e1e1e;
  }
</style>