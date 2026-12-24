// SpeechToTextButton.jsx
import React, { useState, useEffect, useRef } from 'react';
import { HiOutlineMicrophone, HiOutlineStopCircle } from 'react-icons/hi2';

const SpeechToTextButton = ({ onTranscript, onListeningChange, className }) => {
  const [isListening, setIsListening] = useState(false);
  const [isSupported, setIsSupported] = useState(false);

  const recognitionRef = useRef(null);
  const onTranscriptRef = useRef(onTranscript);
  const onListeningChangeRef = useRef(onListeningChange);

  useEffect(() => {
    onTranscriptRef.current = onTranscript;
    onListeningChangeRef.current = onListeningChange;
  }, [onTranscript, onListeningChange]);

  useEffect(() => {
    const SpeechRecognition =
      window.SpeechRecognition || window.webkitSpeechRecognition;

    if (SpeechRecognition) {
      setIsSupported(true);
      const recognition = new SpeechRecognition();
      recognition.lang = 'vi-VN';
      recognition.interimResults = false;

      recognition.onstart = () => {
        setIsListening(true);
        onListeningChangeRef.current(true);
      };

      recognition.onresult = (event) => {
        const transcript = event.results[0][0].transcript;
        onTranscriptRef.current(transcript);
      };

      recognition.onerror = (event) => {
        console.error('Lỗi nhận dạng giọng nói:', event.error);
        setIsListening(false);
        onListeningChangeRef.current(false);
      };

      recognition.onend = () => {
        setIsListening(false);
        onListeningChangeRef.current(false);
      };

      recognitionRef.current = recognition;
    } else {
      setIsSupported(false);
      console.warn('Trình duyệt không hỗ trợ SpeechRecognition.');
    }

    return () => {
      if (recognitionRef.current) {
        recognitionRef.current.stop();
      }
    };
  }, []);

  const handleClick = () => {
    if (!recognitionRef.current) return;

    if (isListening) {
      recognitionRef.current.stop();
    } else {
      try {
        recognitionRef.current.start();
      } catch (error) {
        console.error('Không thể bắt đầu ghi âm:', error);
      }
    }
  };

  if (!isSupported) {
    return null;
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      title={isListening ? 'Dừng ghi âm' : 'Nhấn để nói'}
      aria-label={isListening ? 'Dừng ghi âm' : 'Nhập bằng giọng nói'}
      className={`chatbot-mic-btn ${isListening ? 'is-listening' : ''} ${className || ''}`}
    >
      {isListening ? (
        <HiOutlineStopCircle size={19} />
      ) : (
        <HiOutlineMicrophone size={17} />
      )}
    </button>
  );
};

export default SpeechToTextButton;
