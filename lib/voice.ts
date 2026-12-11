"use client";
import { useEffect, useState } from "react";

// 浏览器自带的语音能力:朗读(speechSynthesis)和语音输入(SpeechRecognition)。
// 朗读只用自然语音(如 Edge 里名字带 Natural 的声音);机械的系统声音一律不用,页面上也不显示朗读按钮。
const NATURAL = /natural|premium|enhanced|siri/i;

function naturalVoice(): SpeechSynthesisVoice | undefined {
  if (typeof window === "undefined" || !window.speechSynthesis) return undefined;
  const list = window.speechSynthesis.getVoices().filter((v) => v.lang.startsWith("en") && NATURAL.test(v.name));
  return list.find((v) => v.lang === "en-US") ?? list[0];
}

export function useNaturalVoice(): boolean {
  const [ok, setOk] = useState(false);
  useEffect(() => {
    const check = () => setOk(!!naturalVoice());
    check();
    window.speechSynthesis?.addEventListener("voiceschanged", check);
    return () => window.speechSynthesis?.removeEventListener("voiceschanged", check);
  }, []);
  return ok;
}

export function speak(text: string, rate?: number): string {
  const voice = naturalVoice();
  if (!voice) return "当前浏览器没有自然语音";
  const u = new SpeechSynthesisUtterance(text);
  u.voice = voice;
  u.lang = voice.lang;
  // 没指定语速时用「我的」页里保存的偏好。
  u.rate = rate ?? (Number(localStorage.getItem("ciqing.pref.rate")) || 1);
  window.speechSynthesis.cancel();
  window.speechSynthesis.speak(u);
  return "";
}

export function listen(lang: string, onText: (t: string) => void, onNote: (n: string) => void) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const w = window as any;
  const R = w.SpeechRecognition || w.webkitSpeechRecognition;
  if (!R) {
    onNote("当前浏览器不支持语音输入");
    return;
  }
  try {
    const r = new R();
    r.lang = lang;
    r.interimResults = false;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    r.onresult = (e: any) => {
      onText(e.results[0][0].transcript);
      onNote("");
    };
    r.onerror = () => onNote("没有听到声音,或麦克风未授权");
    r.start();
    onNote("正在听,请说话……");
  } catch {
    onNote("语音输入启动失败");
  }
}
