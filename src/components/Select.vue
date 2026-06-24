<script setup>
import {
  ref,
  computed,
  watch,
  nextTick,
  useTemplateRef,
  onMounted,
  onUnmounted,
} from "vue";
import { useWindowSize, useElementBounding } from "@vueuse/core";
import { theme } from "@stores/theme";
import Spinner from "@icons/Spinner.vue";
import CloseCircle from "@icons/CloseCircle.vue";
import ChevronExpand from "@icons/ChevronExpand.vue";

const props = defineProps({
  disabled: { type: Boolean, default: false },
  options: { default: () => [] },
  placeholder: { default: "Selecione uma opção" },
  searchPlaceholder: {},
  params: { default: () => [] },
  hideSearch: { type: Boolean },
  modelValue: {},
  sort: { type: Function, default: (a, b) => a.Label.localeCompare(b.Label) },
  required: { type: Boolean, default: false },
});
const emit = defineEmits(["update:modelValue"]);

const inputSearch = useTemplateRef("inputSearch");
const loading = ref(false);
const localOptions = ref(props.options || []);
const search = ref("");
const selected = ref(null);
const isOpen = ref(false);
const selectRef = useTemplateRef("selectRef");
const dropdownRef = useTemplateRef("dropdownRef");

const setSelectedByValue = (value) => {
  if (value === undefined) return void (selected.value = null);
  const found = localOptions.value.find((o) => o.Value === value);
  selected.value = found || null;
};

watch(
  () => props.modelValue,
  (value) => {
    if (value !== undefined) setSelectedByValue(value);
  },
  { immediate: true },
);
watch(
  () => props.options,
  (value) => {
    localOptions.value = [...value];
  },
);

const isSelected = (option) =>
  selected.value && selected.value.Value == option.Value;
const filtered = computed(() =>
  localOptions.value.filter((o) =>
    o.Label.toLowerCase().includes(search.value),
  ),
);
const sortedOptions = computed(() =>
  [...(props.options ? filtered.value : localOptions.value)].sort(props.sort),
);

const { width, height } = useWindowSize();
const { top, bottom, left, width: selectWidth } = useElementBounding(selectRef);
const dropdownStyle = ref({});

const updatePosition = () => {
  if (selectRef.value) {
    const rect = selectRef.value.getBoundingClientRect();
    dropdownStyle.value = {
      top: `${rect.bottom}px`,
      left: `${rect.left}px`,
      width: `${rect.width}px`,
    };
  }
};

const toggle = async (e) => {
  if (
    !props.disabled &&
    e.currentTarget instanceof HTMLElement &&
    "remove-item" != e.currentTarget.id
  ) {
    isOpen.value = !isOpen.value;
    if (isOpen.value) {
      await nextTick();
      updatePosition();
    }
  }
};

const selectOption = (option) => {
  selected.value = option;
  isOpen.value = false;
  const parsed =
    "string" == typeof option.Value ? parseInt(option.Value) : option.Value;
  const value = isNaN(parsed) ? option.Value : parsed;
  emit("update:modelValue", value);
};

const onClickOutside = (e) => {
  if (
    e.target instanceof Node &&
    selectRef.value &&
    dropdownRef.value &&
    !selectRef.value.contains(e.target) &&
    !dropdownRef.value.contains(e.target)
  )
    isOpen.value = false;
};

onMounted(() => {
  if (props.modelValue !== undefined) setSelectedByValue(props.modelValue);
  document.addEventListener("mousedown", onClickOutside);
});
onUnmounted(() => document.removeEventListener("mousedown", onClickOutside));

watch([width, height, top, bottom, left, selectWidth], () => {
  if (isOpen.value) updatePosition();
});
watch(isOpen, async (value) => {
  if (value) {
    await nextTick();
    updatePosition();
    if (!props.hideSearch && inputSearch.value) inputSearch.value.focus();
  }
  search.value = "";
});
</script>

<template>
  <div ref="selectRef" class="w-full relative">
    <div
      :class="[
        'relative z-0 w-full ring-1 rounded-md pl-3 h-12 placeholder:text-white/45 transition flex items-center',
        [
          required ? 'ring-red-500' : 'ring-from/15',
          isOpen ? 'bg-from/70' : 'bg-from/40',
          disabled ? '' : 'cursor-pointer',
        ],
      ]"
      @click="toggle"
    >
      <div
        :class="[
          'w-full pr-10 rounded-md truncate',
          {
            'text-white/50':
              !selected || Array.isArray(selected) || !selected.Label,
          },
        ]"
      >
        {{
          selected && !Array.isArray(selected) && selected.Label
            ? selected.Label
            : placeholder
        }}
      </div>
      <div class="absolute inset-y-0 right-0 flex items-center pl-2 pr-4">
        <Transition name="fade" mode="out-in">
          <component
            :is="required ? CloseCircle : ChevronExpand"
            :class="['size-4', required ? 'text-red-500' : 'text-white/30']"
            aria-hidden="true"
          />
        </Transition>
      </div>
    </div>
    <Transition name="fade-down" mode="out-in">
      <Teleport v-if="isOpen" to="body">
        <div
          :style="dropdownStyle"
          class="absolute z-[9999] bg-from ring-1 p-2 ring-white/5 after:absolute after:top-0 after:left-0 after:w-full after:h-full after:bg-white/[0.025] after:z-0 space-y-1 animate-fade-in rounded-lg mt-1 flex flex-col items-stretch max-h-[21.5rem]"
          ref="dropdownRef"
        >
          <div v-if="(!hideSearch && filtered.length > 7) || search">
            <input
              ref="inputSearch"
              type="text"
              class="relative z-10 w-full bg-white/[0.025] ring-1 ring-white/5 rounded-md py-1.5 px-3 placeholder:text-white/30"
              :placeholder="searchPlaceholder"
              v-model="search"
            />
          </div>
          <div
            v-if="loading"
            class="w-full h-24 flex items-center justify-center text-center gap-4 text-white/30"
          >
            <Spinner class="w-6 h-6 min-w-6" />
            <p>Buscando</p>
          </div>
          <div
            v-else-if="
              search && (options ? filtered : localOptions).length <= 0
            "
            class="w-full h-24 flex items-center justify-center text-center text-white/30"
          >
            Nada encontrado
          </div>
          <div
            v-else
            :class="[
              'flex-1 overflow-hidden overflow-y-auto space-y-0.5',
              theme.grayscale
                ? 'scrollbar-custom-grayscale'
                : 'scrollbar-custom',
            ]"
          >
            <div
              v-for="(option, index) in sortedOptions"
              :key="index"
              @click="selectOption(option)"
              :class="[
                'relative z-10 rounded-md py-1.5 px-3 cursor-pointer ring-1 transition truncate',
                [
                  isSelected(option)
                    ? theme.grayscale
                      ? 'bg-white text-black ring-white'
                      : 'bg-main ring-main text-mainText'
                    : theme.grayscale
                      ? 'text-white/30 ring-transparent hover:bg-white/10 hover:ring-white/50 hover:text-white'
                      : 'text-white/50 ring-transparent hover:bg-main/10 hover:ring-main/50 hover:text-white',
                ],
              ]"
            >
              {{ option.Label }}
            </div>
          </div>
        </div>
      </Teleport>
    </Transition>
  </div>
</template>
