'use strict';

/**
 * Custom Input Web Component
 * Features:
 * - Input restrictions (number, english, korean, custom regex)
 * - Length limitation
 * - Case transformation (upper, lower)
 * - Error message display targeting
 * - Next focus management
 * - Custom styling via CSS variables
 * - Masking (auto-format)
 * - Secure Masking (partial hiding)
 * - Delayed Masking (peek effect)
 */
class FormattedInput extends HTMLElement {
  static get observedAttributes() {
    return [
      'value',
      'placeholder',
      'type',
      'allowed-pattern',
      'mask',
      'secure-mask',
      'mask-delay',
      'max-length',
      'min-length',
      'required',
      'validate-pattern',
      'text-transform',
      'error-target',
      'error-message',
      'next-focus',
      'disabled',
      'readonly'
    ];
  }

  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
    this._internals = this.attachInternals ? this.attachInternals() : null;
    this._customValidator = null;
    this._isInternalChange = false;
    this._rawValue = ''; // Store the actual unmasked value
    this._peekIndex = -1; // Index of the character currently peeking (visible)
    this._peekTimeout = null;
  }
  
  set customValidator(fn) {
      if (typeof fn === 'function') {
          this._customValidator = fn;
      }
  }

  connectedCallback() {
    this.render();
    this.setupEventListeners();
  }

  disconnectedCallback() {
    // Cleanup if necessary
    if (this._peekTimeout) clearTimeout(this._peekTimeout);
  }

  attributeChangedCallback(name, oldValue, newValue) {
    if (oldValue === newValue) return;
    
    if (name === 'value') {
        // External set
        if (!this._isInternalChange) {
            this._rawValue = newValue || '';
            this.updateDisplay();
        }
    }
  }

  get inputElement() {
    return this.shadowRoot.querySelector('input');
  }

  get value() {
    // Return raw value for logic
    return this._rawValue;
  }

  set value(val) {
    this._rawValue = val || '';
    this.updateDisplay();
    this.setAttribute('value', this._rawValue);
  }

  updateDisplay() {
      if (!this.inputElement) return;
      // Filter raw value to ensure it matches allowed types (if needed)
      // Display formatted value
      const formatted = this.formatValue(this._rawValue);
      
      if (this.inputElement.value !== formatted) {
          this._isInternalChange = true;
          this.inputElement.value = formatted;
          this._isInternalChange = false;
      }
  }

  setupEventListeners() {
    const input = this.inputElement;
    if (!input) return;

    input.addEventListener('input', (e) => this.handleInput(e));
    input.addEventListener('keydown', (e) => this.handleKeydown(e));
    input.addEventListener('blur', (e) => this.validate());
  }

  formatValue(val) {
      if (!val) return '';
      const secureMask = this.getAttribute('secure-mask');
      const mask = secureMask || this.getAttribute('mask');
      if (!mask) return val;
      
      let rawVal = val; 
      let formatted = '';
      let valIdx = 0;
      
      for (let i = 0; i < mask.length; i++) {
          if (valIdx >= rawVal.length) break;
          
          const maskChar = mask[i];
          const valChar = rawVal[valIdx];
          
          if (maskChar === '0') {
              // Digit placeholder
              if (/[0-9]/.test(valChar)) {
                  formatted += valChar;
                  valIdx++;
              } else {
                  valIdx++; // skip invalid char
                  i--; // retry mask
              }
          } else if (maskChar === 'A') {
               // Alpha placeholder
               if (/[a-zA-Z]/.test(valChar)) {
                   formatted += valChar;
                   valIdx++;
               } else {
                   valIdx++;
                   i--;
               }
          } else if (maskChar === '*') {
               // Secure Digit placeholder (hidden) OR Any placeholder
               // If secure-mask is active, * means SHOW ASTERISK but keep value hidden
               if (secureMask) {
                   // CHECK PEEK
                   if (valIdx === this._peekIndex) {
                       formatted += valChar; // Show real char
                   } else {
                       formatted += '*'; // Show asterisk
                   }
                   valIdx++;
               } else {
                   // Normal mask wildcard
                   formatted += valChar;
                   valIdx++;
               }
          } else {
              // Separator
              formatted += maskChar;
          }
      }
      
      return formatted;
  }

  handleInput(e) {
    const input = this.inputElement;
    const inputVal = input.value;
    const inputType = e.inputType; 
    const secureMask = this.getAttribute('secure-mask');
    const mask = secureMask || this.getAttribute('mask');
    const maskDelay = this.getAttribute('mask-delay');

    // If no mask, simple filtering
    if (!mask) {
        let cleanVal = inputVal;
        cleanVal = this.applyFilters(cleanVal);
        this._rawValue = cleanVal;
        
        if (input.value !== cleanVal) {
             const scrollPos = input.selectionStart;
             this._isInternalChange = true;
             input.value = cleanVal;
             this._isInternalChange = false;
             try { input.setSelectionRange(scrollPos, scrollPos); } catch(e){}
        }
        
        this.emitEvents();
        return;
    }

    // Masking Handling
    if (secureMask) {
        // Secure Mask: inputVal is masked (contains *), so we depend on event type
        if (inputType === 'insertText' || inputType === 'insertCompositionText') {
             if (e.data) {
                 this._rawValue += e.data;
                 
                 // PEEK LOGIC: Assuming we appended to the end
                 // Only peek if delay is set
                 if (maskDelay) {
                     this._peekIndex = this._rawValue.length - 1;
                     
                     if (this._peekTimeout) clearTimeout(this._peekTimeout);
                     this._peekTimeout = setTimeout(() => {
                         this._peekIndex = -1;
                         this.updateDisplay();
                     }, parseInt(maskDelay));
                 }
             }
        } else if (inputType === 'deleteContentBackward') {
             this._rawValue = this._rawValue.slice(0, -1);
             this._peekIndex = -1; // Cancel peek on delete
        } else {
             // Fallback
        }
    } else {
        // Normal mask: inputVal contains visible chars and separators
        const separators = mask.replace(/[0A\*]/g, '').split('');
        const separatorSet = new Set(separators);
        
        let newRaw = '';
        for (let char of inputVal) {
            if (!separatorSet.has(char)) {
                newRaw += char;
            }
        }
        this._rawValue = newRaw;
    }

    // Filter raw value again
    this._rawValue = this.applyFilters(this._rawValue, true);
    
    // Check max length based on Mask Slots
    const maskSlots = mask.replace(/[^0A\*]/g, '').length;
    if (this._rawValue.length > maskSlots) {
        this._rawValue = this._rawValue.slice(0, maskSlots);
    }
    
    // Re-render
    this.updateDisplay();
    
    // Fix cursor
    if (secureMask) {
         try { input.setSelectionRange(input.value.length, input.value.length); } catch(e){}
    }

    this.emitEvents();
  }
  
  applyFilters(val, isRaw = false) {
      let value = val; // val is raw here usually
      
      const transform = this.getAttribute('text-transform');
      if (transform === 'uppercase') value = value.toUpperCase();
      if (transform === 'lowercase') value = value.toLowerCase();

      // Allowed Pattern
      const pattern = this.getAttribute('allowed-pattern');
      if (pattern) {
          const regex = this.getRegex(pattern);
          if (regex) {
             let negativePattern;
             if (pattern === 'number') negativePattern = /[^0-9]/g;
             else if (pattern === 'english') negativePattern = /[^a-zA-Z]/g;
             else if (pattern === 'korean') negativePattern = /[^ㄱ-ㅎ|ㅏ-ㅣ|가-힣]/g;
             else if (pattern.startsWith('[') && pattern.endsWith(']')) {
                 negativePattern = new RegExp(`[^${pattern.slice(1, -1)}]`, 'g');
             }
             if (negativePattern) {
                 value = value.replace(negativePattern, '');
             }
          }
      }
      return value;
  }
  
  emitEvents() {
     if (this.checkValidity(this._rawValue)) {
        this.clearError();
     }
     this.dispatchEvent(new CustomEvent('input', { bubbles: true, composed: true, detail: { value: this._rawValue } }));
  }

  handleKeydown(e) {
    if (e.key === 'Enter') {
      const nextFocusId = this.getAttribute('next-focus');
      if (nextFocusId) {
        const nextElement = document.getElementById(nextFocusId);
        if (nextElement) {
          nextElement.focus();
          e.preventDefault();
        }
      }
    }
  }

  getRegex(pattern) {
      if (pattern === 'number') return /^[0-9]*$/;
      if (pattern === 'english') return /^[a-zA-Z]*$/;
      if (pattern === 'korean') return /^[ㄱ-ㅎ|ㅏ-ㅣ|가-힣]*$/;
      try {
          return new RegExp(`^${pattern}*$`);
      } catch(e) {
          console.warn('Invalid regex pattern:', pattern);
          return null;
      }
  }

  validate() {
    const valid = this.checkValidity(this._rawValue); // Validate RAW value
    if (!valid) {
        this.showError();
        this.dispatchEvent(new CustomEvent('validation-error', { bubbles: true, composed: true }));
        return false;
    } else {
        this.clearError();
        this.dispatchEvent(new CustomEvent('validation-success', { bubbles: true, composed: true }));
        return true;
    }
  }

  checkValidity(value) {
      // 1. Min Length
      const minLength = this.getAttribute('min-length');
      if (minLength && value.length < parseInt(minLength)) return false;

      // 2. Required
      const required = this.hasAttribute('required');
      if (required && (!value || value.trim() === '')) return false;

      // 3. Max Length (Raw check)
      const maxLength = this.getAttribute('max-length');
      if (maxLength && value.length > parseInt(maxLength)) return false;

      // 4. Validate Pattern
      const validatePattern = this.getAttribute('validate-pattern');
      if (validatePattern) {
          if (!value && !required) return true;
          try {
              const regex = new RegExp(validatePattern);
              if (!regex.test(value)) return false;
          } catch(e) { console.warn(e); }
      }

      // 5. Custom Validator
      if (this._customValidator) {
          if (!this._customValidator(value)) return false;
      }
      
      return true;
  }

  showError() {
      const msg = this.getAttribute('error-message') || 'Invalid input';
      const targetId = this.getAttribute('error-target');
      
      this.inputElement.classList.add('error');

      if (targetId) {
          const target = document.getElementById(targetId);
          if (target) {
              target.textContent = msg;
              target.style.display = 'block';
          }
      }
  }

  clearError() {
      this.inputElement.classList.remove('error');
      const targetId = this.getAttribute('error-target');
      if (targetId) {
          const target = document.getElementById(targetId);
          if (target) {
              target.textContent = '';
              target.style.display = 'none';
          }
      }
  }
  
  focus() {
      if (this.inputElement) this.inputElement.focus();
  }

  render() {
    const placeholder = this.getAttribute('placeholder') || '';
    const type = this.getAttribute('type') || 'text';
    const maxLength = this.getAttribute('max-length') || '';
    const disabled = this.hasAttribute('disabled') ? 'disabled' : '';
    const readonly = this.hasAttribute('readonly') ? 'readonly' : '';

    this.shadowRoot.innerHTML = `
      <style>
        :host {
          display: inline-block;
          font-family: var(--font-family, sans-serif);
          width: var(--width, 100%);
        }
        
        div.container {
            position: relative;
            display: flex;
            align-items: center;
        }

        input {
          box-sizing: border-box;
          width: 100%;
          padding: var(--padding, 8px 12px);
          font-size: var(--font-size, 16px);
          border: var(--border, 1px solid #ccc);
          border-radius: var(--border-radius, 4px);
          outline: none;
          transition: border-color 0.2s;
          background-color: var(--bg-color, white);
          color: var(--text-color, black);
        }

        input:focus {
          border-color: var(--focus-border-color, #007bff);
          box-shadow: var(--focus-box-shadow, 0 0 0 2px rgba(0, 123, 255, 0.2));
        }

        input:disabled {
            background-color: var(--disabled-bg-color, #f5f5f5);
            cursor: not-allowed;
        }

        input.error {
            border-color: var(--error-color, #dc3545);
        }
      </style>
      <div class="container">
        <input 
            type="${type}" 
            placeholder="${placeholder}" 
            ${maxLength ? `maxlength="${maxLength}"` : ''}
            ${disabled}
            ${readonly}
        />
      </div>
    `;
  }
}

customElements.define('formatted-input', FormattedInput);

/**
 * Semantic Wrappers
 */

class InputKor extends FormattedInput {
    connectedCallback() {
        if (!this.hasAttribute('allowed-pattern')) {
            this.setAttribute('allowed-pattern', 'korean');
        }
        super.connectedCallback();
    }
}
customElements.define('input-kor', InputKor);

class InputEng extends FormattedInput {
    connectedCallback() {
        if (!this.hasAttribute('allowed-pattern')) {
            this.setAttribute('allowed-pattern', 'english');
        }
        super.connectedCallback();
    }
}
customElements.define('input-eng', InputEng);

class InputNum extends FormattedInput {
    connectedCallback() {
        if (!this.hasAttribute('allowed-pattern')) {
            this.setAttribute('allowed-pattern', 'number');
        }
        super.connectedCallback();
    }
}
customElements.define('input-num', InputNum);

class InputStd extends FormattedInput {
    // Standard version, basically alias to formatted-input
}
customElements.define('input-std', InputStd);
