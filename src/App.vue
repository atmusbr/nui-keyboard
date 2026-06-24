<script setup>
import { ref, computed, nextTick, useTemplateRef, onMounted } from "vue";
import { vMaska } from "maska/vue";
import fetchNui from "@utils/fetchNui";
import registerTheme from "@utils/registerTheme";
import { theme } from "@stores/theme";
import { useNuiEvent } from "@composables/useNuiEvent";
import { useKeyboard } from "@composables/useKeyboard";
import Select from "@components/Select.vue";
import Slider from "@components/Slider.vue";
import CheckCircle from "@icons/CheckCircle.vue";
import Copy from "@icons/Copy.vue";
import CloseCircle from "@icons/CloseCircle.vue";

const digitsOnly = (value) => value?.toString().replace(/\D/g, "") ?? "";

const getSliderRange = (row) => {
  if ("slider" === row.Mode) {
    const r = row;
    return {
      min: "number" == typeof r.Min ? r.Min : 0,
      max: "number" == typeof r.Max ? r.Max : 100,
    };
  }
  return { min: 0, max: 100 };
};

const normalizeOptions = (options) =>
  Array.isArray(options)
    ? options.map((o) =>
        "string" == typeof o
          ? { Label: o, Value: o }
          : o && "object" == typeof o && "Label" in o && "Value" in o
            ? { Label: o.Label, Value: o.Value }
            : { Label: "", Value: "" },
      )
    : [];

const rows = ref([]);
const title = ref("");
const subtitle = ref("");
const show = ref(false);
const hideCancel = ref(false);
const showValidation = ref(false);
const inputs = useTemplateRef("inputs");
const copiedState = ref({});

const allSaved = computed(() => rows.value.every((e) => e.Save));

const numberInvalid = (row) =>
  "number" === row.Mode &&
  (isNaN(parseInt(digitsOnly(row.Value))) ||
    parseInt(digitsOnly(row.Value)) <= 0);

const rowInvalid = (row) => (row.Required && !row.Value) || numberInvalid(row);

const showRow = (row) =>
  ("text" === row.Mode ||
    "number" === row.Mode ||
    (!row.Save && "password" === row.Mode) ||
    "area" === row.Mode ||
    "slider" === row.Mode ||
    (!row.Save &&
      "options" === row.Mode &&
      row.Options &&
      Array.isArray(row.Options)) ||
    "button" === row.Mode) &&
  !(row.Save && !row.Value?.toString());

const submit = () => {
  rows.value.some((row) => {
    if (row.Required && !row.Value) return true;
    if ("number" === row.Mode) {
      const n = parseInt(digitsOnly(row.Value));
      if (isNaN(n) || n <= 0) return true;
    }
    return false;
  })
    ? (showValidation.value = true)
    : (fetchNui("Success", {
        Inputs: rows.value
          .map((row) => {
            if ("button" === row.Mode) return null;
            if (
              ("number" === row.Mode || "slider" === row.Mode) &&
              "number" != typeof row.Value
            ) {
              const n = digitsOnly(row.Value);
              return isNaN(parseInt(n)) ? "" : parseInt(n);
            }
            return row.Value ?? "";
          })
          .filter((e) => null != e),
      }),
      (show.value = false));
};

const close = () => {
  fetchNui("Close");
  show.value = false;
};

const triggerButton = (row) => {
  if (row.Event) {
    fetchNui("Button", { Event: row.Event, Params: row.Params });
    show.value = false;
  }
};

const copyToClipboard = (index, text) => {
  try {
    let el = document.createElement("textarea");
    document.body.appendChild(el);
    el.style.position = "fixed";
    el.style.left = "-999999px";
    el.style.top = "-999999px";
    el.style.opacity = "0";
    el.value = text;
    el.select();
    el.setSelectionRange(0, 99999);
    if (document.execCommand("copy")) {
      copiedState.value[index.toString()] = true;
      setTimeout(() => {
        delete copiedState.value[index.toString()];
      }, 1500);
    }
    document.body.removeChild(el);
  } catch (e) {}
};

useNuiEvent("Open", async (e) => {
  showValidation.value = false;
  title.value = e.Title || "";
  subtitle.value = e.Subtitle || "";
  hideCancel.value = e.HideCancel || false;
  rows.value = e.Rows
    ? e.Rows.map((row) => {
        let mapped,
          value = row.Value;
        if (null == value) value = "";
        else if ("string" == typeof value && "number" === row.Mode) {
          const n = parseInt(digitsOnly(value));
          value = isNaN(n) ? "" : n;
        }
        if ("slider" === row.Mode) {
          if ("string" == typeof value) {
            const f = parseFloat(value);
            value = isNaN(f) ? 0 : f;
          } else if ("number" != typeof value) value = 0;
          if (void 0 === row.Min || null === row.Min || isNaN(row.Min))
            row.Min = 0;
          if (void 0 === row.Max || null === row.Max || isNaN(row.Max))
            row.Max = 100;
          if (value < row.Min) value = row.Min;
          if (value > row.Max) value = row.Max;
          mapped = {
            Mode: "slider",
            Min: row.Min,
            Max: row.Max,
            Value: value,
            Placeholder: row.Placeholder,
            Required: row.Required,
          };
        } else if ("options" === row.Mode && row.Options) {
          mapped = {
            Mode: "options",
            Options: normalizeOptions(row.Options),
            Value: value,
            Placeholder: row.Placeholder,
            Required: row.Required,
          };
        } else
          mapped =
            "button" === row.Mode
              ? {
                  Mode: "button",
                  Event: row.Event || "",
                  Params: row.Params || null,
                  Placeholder: row.Placeholder,
                }
              : {
                  Mode: row.Mode,
                  Value: value,
                  Placeholder: row.Placeholder,
                  Save: row.Save || false,
                  Required: row.Required,
                };
        return mapped;
      })
    : [];
  show.value = true;
  await nextTick();
  if (inputs.value && !allSaved.value) {
    const input = inputs.value.querySelector("input:not(.save)"),
      textarea = inputs.value.querySelector("textarea:not(.save)");
    input ? input.focus() : textarea && textarea.focus();
  }
});

useKeyboard("Escape", () => {
  if (show.value && !hideCancel.value) close();
});

onMounted(() => {
  registerTheme({
    main: {
      rgb: true,
      fromTo: true,
      hover: true,
      grayscaleCheck: true,
      default: "#5865f2",
    },
    mainText: { rgb: true, default: "#ffffff" },
    "accept-letter": { rgb: true, default: "#dcffe9" },
    "accept-background": { rgb: true, hover: true, default: "#3fa466" },
    "reject-letter": { rgb: true, default: "#ffe8e8" },
    "reject-background": { rgb: true, hover: true, default: "#ad4443" },
  });
});
</script>

<template>
  <div class="size-full flex items-center justify-center">
    <Transition name="zoom">
      <div
        v-if="show"
        class="w-96 rounded-xl flex flex-col bg-default relative overflow-hidden"
      >
        <div
          class="absolute overflow-hidden top-0 left-0 w-full h-full z-0 pointer-events-none opacity-50"
        >
          <div
            :class="[
              'absolute -top-28 -left-24 w-48 h-48 opacity-40',
              theme.grayscale
                ? 'bg-shadow-circle-grayscale'
                : 'bg-shadow-circle',
            ]"
          ></div>
          <div
            :class="[
              'absolute -top-14 -left-12 w-48 h-48 opacity-20',
              theme.grayscale
                ? 'bg-shadow-circle-grayscale'
                : 'bg-shadow-circle',
            ]"
          ></div>
          <div
            :class="[
              'absolute -bottom-12 -right-7 w-44 h-44 opacity-25',
              theme.grayscale
                ? 'bg-shadow-circle-grayscale'
                : 'bg-shadow-circle',
            ]"
          ></div>
          <div
            :class="[
              'absolute -bottom-16 -right-14 w-48 h-48 opacity-15',
              theme.grayscale
                ? 'bg-shadow-circle-grayscale'
                : 'bg-shadow-circle',
            ]"
          ></div>
        </div>
        <h1 class="font-medium mt-7 text-center relative">{{ title }}</h1>
        <p class="mt-1 text-sm text-white/50 text-center relative">{{
          subtitle
        }}</p>
        <div
          class="p-6 flex flex-col items-stretch gap-2.5 relative"
          ref="inputs"
        >
          <template v-for="(row, index) in rows" :key="index">
            <div v-if="showRow(row)" class="w-full relative">
              <div
                v-if="
                  row.Save &&
                  ('text' === row.Mode ||
                    'number' === row.Mode ||
                    'area' === row.Mode) &&
                  row.Value?.toString()
                "
                :class="[
                  'absolute right-3 z-10 group',
                  'area' === row.Mode ? 'top-3' : 'top-1/2 -translate-y-1/2',
                ]"
              >
                <div
                  class="absolute bottom-full -mb-2 left-1/2 -translate-x-1/2 text-xs bg-from/90 rounded-md py-1 px-2 opacity-0 scale-0 group-hover:opacity-100 group-hover:scale-100 group-hover:mb-2 transition-all pointer-events-none"
                >
                  {{ copiedState[index] ? "Copiado" : "Copiar" }}
                </div>
                <button
                  :class="[
                    'size-5 flex items-center justify-center transition-opacity hover:opacity-100',
                    copiedState[index]
                      ? 'text-green-500 opacity-100'
                      : 'opacity-50',
                  ]"
                  @click="
                    copiedState[index]
                      ? null
                      : copyToClipboard(index, row.Value?.toString() || '')
                  "
                >
                  <component
                    :is="copiedState[index] ? CheckCircle : Copy"
                    class="size-4"
                  />
                </button>
              </div>
              <Transition name="fade">
                <CloseCircle
                  v-if="
                    showValidation && rowInvalid(row) && 'options' !== row.Mode
                  "
                  :class="[
                    'size-4 absolute right-3 z-10 flex items-center justify-center text-red-500 pointer-events-none',
                    'area' === row.Mode ? 'top-3' : 'top-1/2 -translate-y-1/2',
                  ]"
                />
              </Transition>
              <input
                v-if="
                  'text' === row.Mode ||
                  'number' === row.Mode ||
                  'password' === row.Mode
                "
                :id="`row-${index}`"
                :disabled="row.Save"
                :type="'password' === row.Mode ? 'password' : 'text'"
                :class="[
                  'relative z-0 w-full bg-from/40 ring-1 rounded-md pl-3 h-12 leading-10 placeholder:text-white/45 focus:bg-from/70 transition',
                  [
                    showValidation && rowInvalid(row)
                      ? 'ring-red-500'
                      : 'ring-from/15',
                    row.Save ? 'pr-9 save' : 'pr-3',
                  ],
                ]"
                :placeholder="row.Placeholder"
                :value="row.Value ?? ''"
                :data-maska-tokens="
                  'number' === row.Mode ? '0:\\d:multiple' : ''
                "
                @keydown.enter.prevent="submit"
                v-maska="'number' === row.Mode ? '0' : undefined"
                v-model="row.Value"
              />
              <textarea
                v-else-if="'area' == row.Mode"
                :id="`row-${index}`"
                :disabled="row.Save"
                rows="5"
                :class="[
                  'relative z-0 w-full bg-from/40 ring-1 rounded-md pl-3 py-3 placeholder:text-white/35 focus:bg-from/70 transition resize-none block',
                  [
                    showValidation && row.Required && !row.Value
                      ? 'ring-red-500'
                      : 'ring-from/15',
                    row.Save ? 'pr-9 save' : 'pr-3',
                    theme.grayscale
                      ? 'scrollbar-custom-grayscale'
                      : 'scrollbar-custom',
                  ],
                ]"
                :placeholder="row.Placeholder"
                v-model="row.Value"
              ></textarea>
              <Select
                v-else-if="
                  'options' === row.Mode &&
                  row.Options &&
                  Array.isArray(row.Options)
                "
                :options="normalizeOptions(row.Options)"
                :required="showValidation && row.Required && !row.Value"
                :placeholder="row.Placeholder"
                :modelValue="row.Value"
                @update:modelValue="(t) => (row.Value = t)"
              />
              <Slider
                v-else-if="'slider' === row.Mode"
                :required="showValidation && row.Required && !row.Value"
                :placeholder="row.Placeholder"
                :min="getSliderRange(row).min"
                :max="getSliderRange(row).max"
                :step="1"
                :digits="0"
                :model-value="'number' == typeof row.Value ? row.Value : 0"
                @update:modelValue="(t) => (row.Value = t)"
              />
              <button
                v-else-if="'button' === row.Mode"
                :class="[
                  'w-full rounded-md h-12 font-medium transition-colors',
                  theme.grayscale
                    ? 'bg-white text-from hover:bg-neutral-300'
                    : 'bg-main text-mainText hover:bg-mainHover',
                ]"
                @click="triggerButton(row)"
              >
                {{ row.Placeholder }}
              </button>
              <Transition name="fade-down">
                <p
                  v-if="showValidation && rowInvalid(row)"
                  class="text-red-500 text-xs -mt-1"
                >
                  {{
                    ("number" !== row.Mode && "slider" !== row.Mode) ||
                    !(
                      isNaN(parseInt(digitsOnly(row.Value))) ||
                      parseInt(digitsOnly(row.Value)) <= 0
                    )
                      ? "Campo obrigatório"
                      : "Valor deve ser maior que 0"
                  }}.
                </p>
              </Transition>
            </div>
          </template>
        </div>
        <div class="flex items-stretch px-6 pb-6 gap-4 relative">
          <button
            v-if="allSaved"
            class="flex-1 flex items-center justify-center font-medium transition-colors tracking-widest rounded-md py-3 text-mainText bg-main hover:bg-mainHover"
            @click="close"
          >
            Fechar
          </button>
          <template v-else>
            <button
              v-if="!hideCancel"
              class="flex-1 flex items-center justify-center font-medium transition-colors tracking-widest rounded-md py-3 text-reject-letter bg-reject-background hover:bg-reject-backgroundHover"
              @click="close"
            >
              Cancelar
            </button>
            <button
              class="flex-1 flex items-center justify-center font-medium transition-colors tracking-widest rounded-md py-3 text-accept-letter bg-accept-background hover:bg-accept-backgroundHover"
              @click="submit"
            >
              Enviar
            </button>
          </template>
        </div>
      </div>
    </Transition>
  </div>
</template>
