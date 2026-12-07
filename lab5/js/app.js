const API_BASE_URL = 'http://localhost:8000';
const POLL_INTERVAL_MS = 5 * 60 * 1000; // 5 минут

class ClientSubmission {
    constructor(login, password, direction, consent) {
        this.login = login;
        this.password = password;
        this.direction = direction;
        this.consent = consent;
        this.submittedAt = new Date().toLocaleString('ru-RU');
    }

    toPayload() {
        return {
            login: this.login,
            password: this.password,
            direction: this.direction,
            consent: this.consent,
            submittedAt: this.submittedAt
        };
    }

    formatOutput() {
        const maskedPassword = '*'.repeat(this.password.length || 4);
        return [
            '=== Данные заявки Dolce & Gabbana ===',
            `Время:       ${this.submittedAt}`,
            `Логин:       ${this.login}`,
            `Пароль:      ${maskedPassword}`,
            `Направление: ${this.direction}`,
            `Согласие:    ${this.consent ? 'да' : 'нет'}`,
            '===================================='
        ].join('\n');
    }

    logToConsole() {
        console.log(this.formatOutput());
    }
}

// --- Валидация формы и отправка POST-запроса ---
function validateLogin(value) {
    const trimmed = value.trim();
    if (!trimmed) {
        return { valid: false, message: 'Введите логин или e-mail.' };
    }
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    const loginRegex = /^[a-zA-Z0-9._-]{3,30}$/;
    if (!emailRegex.test(trimmed) && !loginRegex.test(trimmed)) {
        return {
            valid: false,
            message: 'Используйте корректный e-mail или логин (3–30 символов: латиница, цифры, ., _, -).'
        };
    }
    return { valid: true, message: 'Логин выглядит корректно.' };
}

function validatePassword(value) {
    if (!value) {
        return { valid: false, message: 'Введите пароль.' };
    }
    if (/\s/.test(value)) {
        return { valid: false, message: 'Пароль не должен содержать пробелов.' };
    }
    if (value.length < 6) {
        return { valid: false, message: `Ещё ${6 - value.length} симв. (минимум 6).` };
    }
    return { valid: true, message: 'Надёжная длина пароля.' };
}

function validateConsent(checked) {
    if (!checked) {
        return { valid: false, message: 'Необходимо подтвердить согласие.' };
    }
    return { valid: true, message: '' };
}

function setFieldFeedback(inputEl, hintEl, result) {
    if (!hintEl) return;
    hintEl.textContent = result.message;
    hintEl.classList.remove('form-card__hint--error', 'form-card__hint--success');

    if (inputEl) {
        inputEl.classList.remove('form-card__input--invalid', 'form-card__input--valid');
        if (result.message) {
            inputEl.classList.add(result.valid ? 'form-card__input--valid' : 'form-card__input--invalid');
        }
    }

    if (result.message) {
        hintEl.classList.add(result.valid ? 'form-card__hint--success' : 'form-card__hint--error');
    }
}

function setFormStatus(statusEl, text, isError = false) {
    if (!statusEl) return;
    statusEl.textContent = text;
    statusEl.classList.toggle('form-card__status--error', isError);
}

async function sendSubmissionPost(payload) {
    const response = await fetch(`${API_BASE_URL}/submissions`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json'
        },
        body: JSON.stringify(payload)
    });

    if (!response.ok) {
        throw new Error(`Ошибка сервера при отправке (HTTP ${response.status})`);
    }

    const result = await response.json();
    return result?.data ?? result;
}

function initFormHandler() {
    const form = document.getElementById('dg-form');
    if (!form) return;

    const loginInput = document.getElementById('login-input');
    const passwordInput = document.getElementById('password-input');
    const directionSelect = document.getElementById('direction-select');
    const consentCheckbox = document.getElementById('consent-checkbox');
    const submitBtn = document.getElementById('submit-btn');

    const loginHint = document.getElementById('login-hint');
    const passwordHint = document.getElementById('password-hint');
    const consentHint = document.getElementById('consent-hint');
    const statusEl = document.getElementById('form-status');

    const checkLogin = () => {
        const res = validateLogin(loginInput.value);
        setFieldFeedback(loginInput, loginHint, res);
        return res.valid;
    };

    const checkPassword = () => {
        const res = validatePassword(passwordInput.value);
        setFieldFeedback(passwordInput, passwordHint, res);
        return res.valid;
    };

    const checkConsent = () => {
        const res = validateConsent(consentCheckbox.checked);
        setFieldFeedback(null, consentHint, res);
        return res.valid;
    };

    loginInput.addEventListener('input', checkLogin);
    loginInput.addEventListener('blur', checkLogin);

    passwordInput.addEventListener('input', checkPassword);
    passwordInput.addEventListener('blur', checkPassword);

    consentCheckbox.addEventListener('change', checkConsent);

    form.addEventListener('submit', async (event) => {
        event.preventDefault();

        const isLoginOk = checkLogin();
        const isPasswordOk = checkPassword();
        const isConsentOk = checkConsent();

        if (!isLoginOk || !isPasswordOk || !isConsentOk) {
            setFormStatus(statusEl, 'Проверьте выделенные поля — форма заполнена неверно.', true);
            return;
        }

        const submission = new ClientSubmission(
            loginInput.value.trim(),
            passwordInput.value,
            directionSelect.value,
            consentCheckbox.checked
        );
        submission.logToConsole();

        submitBtn.disabled = true;
        setFormStatus(statusEl, 'Отправка данных на сервер...', false);

        try {
            const saved = await sendSubmissionPost(submission.toPayload());
            setFormStatus(
                statusEl,
                `Данные успешно отправлены на сервер (ID записи: ${saved.id ?? 'ok'}).`,
                false
            );
            form.reset();
            setFieldFeedback(loginInput, loginHint, { valid: true, message: '' });
            setFieldFeedback(passwordInput, passwordHint, { valid: true, message: '' });
            setFieldFeedback(null, consentHint, { valid: true, message: '' });
        } catch (error) {
            console.error('Ошибка POST-запроса:', error);
            setFormStatus(
                statusEl,
                `Не удалось отправить данные: ${error.message}. Проверьте запуск mock-json-server.`,
                true
            );
        } finally {
            submitBtn.disabled = false;
        }
    });
}

// --- Асинхронная загрузка таблицы и периодическое обновление ---
function renderStyleTable(tbodyEl, items) {
    tbodyEl.innerHTML = '';

    if (!Array.isArray(items) || items.length === 0) {
        const row = document.createElement('tr');
        const cell = document.createElement('td');
        cell.className = 'style-table__cell text-center';
        cell.colSpan = 4;
        cell.textContent = 'Нет записей для отображения.';
        row.appendChild(cell);
        tbodyEl.appendChild(row);
        return;
    }

    items.forEach((item) => {
        const row = document.createElement('tr');

        const titleCell = document.createElement('td');
        titleCell.className = 'style-table__cell text-left';
        titleCell.textContent = item.title ?? '';

        const collectionCell = document.createElement('td');
        collectionCell.className = 'style-table__cell text-center';
        collectionCell.textContent = item.collection ?? '';

        const materialCell = document.createElement('td');
        materialCell.className = 'style-table__cell text-center';
        materialCell.textContent = item.material ?? '';

        const priceCell = document.createElement('td');
        priceCell.className = 'style-table__cell text-right';
        priceCell.textContent = item.price ?? '';

        row.append(titleCell, collectionCell, materialCell, priceCell);
        tbodyEl.appendChild(row);
    });
}

function setTableStatus(statusEl, text, isError = false) {
    if (!statusEl) return;
    statusEl.textContent = text;
    statusEl.classList.toggle('table-status--error', isError);
}

function initAsyncTable() {
    const tbodyEl = document.getElementById('style-table-body');
    const statusEl = document.getElementById('table-status');
    const refreshBtn = document.getElementById('refresh-table-btn');

    if (!tbodyEl) return;

    let isLoading = false;

    async function loadStyleIcons() {
        if (isLoading) return;
        isLoading = true;
        setTableStatus(statusEl, 'Обновление данных с сервера...', false);

        try {
            const response = await fetch(`${API_BASE_URL}/styleIcons`);
            if (!response.ok) {
                throw new Error(`HTTP ${response.status}`);
            }
            const result = await response.json();
            const data = Array.isArray(result) ? result : result.data;
            renderStyleTable(tbodyEl, data);

            const timeLabel = new Date().toLocaleTimeString('ru-RU');
            setTableStatus(
                statusEl,
                `Данные актуальны (обновлено в ${timeLabel}; автообновление каждые 5 мин).`,
                false
            );
        } catch (error) {
            console.error('Ошибка загрузки таблицы:', error);
            setTableStatus(
                statusEl,
                `Ошибка загрузки данных (${error.message}). Запущен ли mock-json-server на порту 8000?`,
                true
            );
        } finally {
            isLoading = false;
        }
    }

    if (refreshBtn) {
        refreshBtn.addEventListener('click', loadStyleIcons);
    }

    loadStyleIcons();
    const intervalId = window.setInterval(loadStyleIcons, POLL_INTERVAL_MS);

    window.addEventListener('beforeunload', () => {
        window.clearInterval(intervalId);
    });
}

document.addEventListener('DOMContentLoaded', () => {
    initFormHandler();
    initAsyncTable();
});