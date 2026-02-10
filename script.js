let dailyForecastMap = {};
let selectedDayData = [];
let selectedDateObj = null;
let currentVisibility = null;
let lastSunrise = null;
let lastSunset = null;
let lastTimezone = null;

const apiKey = '3fa9768c2cbf0aa1d223689e69ed56ad';

const cityInput = document.querySelector('.city-input');
const searchButton = document.querySelector('.search-button');
const buttons = document.querySelectorAll('.card-btn');
const suggestionsList = document.getElementById('citySuggestions');
const chartContainer = document.querySelector('.chart-container');
let searchHistory = JSON.parse(localStorage.getItem("weatherHistory")) || [];
const progressPath = document.getElementById("progressPath");
const fullPath = document.getElementById("fullPath");
const pathLength = fullPath.getTotalLength();

const sun = document.querySelector('.sun');
const sunriseEl = document.querySelector('.sunrise-time');
const sunsetEl = document.querySelector('.sunset-time');
const arc = document.querySelector('.arc');
const tooltip = document.getElementById("sunTooltip");

const dateText = document.getElementById('dateText');
const timeText = document.getElementById('timeText');

const feelsLikeEl = document.querySelector('.feelsLike');
const humidityEl = document.querySelector('.humidityVal');
const windEl = document.querySelector('.windVal');
const pressureEl = document.querySelector('.pressureVal');

let chart;
let hourlyList = [];

// ......... Card span elements ........
const cardElements = {
    temp: document.querySelector('.condition-item[data-type="temp"] span'),
    humidity: document.querySelector('.condition-item[data-type="humidity"] span'),
    wind: document.querySelector('.condition-item[data-type="wind"] span'),
    pressure: document.querySelector('.condition-item[data-type="pressure"] span'),
    feels_like: document.querySelector('.condition-item[data-type="feels_like"] span'),
    visibility: document.querySelector('.condition-item[data-type="visibility"] span')
};

// .............. WEATHER ICON MAP .............
function getWeatherIcon(main) {
    switch (main.toLowerCase()) {
        case 'clear':
            return 'Assets/Weather/clear.svg';
        case 'clouds':
            return 'Assets/Weather/clouds.svg';
        case 'rain':
            return 'Assets/Weather/rain.svg';
        case 'drizzle':
            return 'Assets/Weather/drizzle.svg';
        case 'snow':
            return 'Assets/Weather/snow.svg';
        case 'thunderstorm':
            return 'Assets/Weather/thunderstorm.svg';
        case 'atmosphere':
        case 'mist':
        case 'haze':
        case 'fog':
            return 'Assets/Weather/atmosphere.svg';
        default:
            return 'Assets/Weather/clouds.svg';
    }
}


// ............. SEARCH EVENTS .............

// Search button click
searchButton.addEventListener('click', () => {
    searchCity(cityInput.value);
});

// Enter key press
cityInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
        searchCity(cityInput.value);
    }
});

sun.addEventListener("mouseenter", () => {
    tooltip.style.display = "block";
});

sun.addEventListener("mouseleave", () => {
    tooltip.style.display = "none";
});

cityInput.addEventListener('input', async () => {
    const query = cityInput.value.trim();

    if (!query) {
        suggestionsList.innerHTML = '';
        suggestionsList.style.display = 'none';
        return;
    }

    try {
        const res = await fetch(
            `https://api.openweathermap.org/geo/1.0/direct?q=${query}&limit=5&appid=${apiKey}`
        );
        const data = await res.json();

        // Clear old suggestions
        suggestionsList.innerHTML = '';
        suggestionsList.style.display = 'block';


        data.forEach(city => {
            const li = document.createElement('li');
            li.textContent = `${city.name}, ${city.state ? city.state + ', ' : ''}${city.country}`;
            li.addEventListener('click', () => {
                cityInput.value = city.name;
                suggestionsList.innerHTML = '';
                searchCity(city.name); // auto-search when suggestion clicked
            });
            suggestionsList.appendChild(li);
        });

    } catch (err) {
        console.error("Autocomplete error:", err);
    }

});

cityInput.addEventListener('focus', () => {

    if (cityInput.value.trim() !== '') return;

    suggestionsList.innerHTML = '';

    searchHistory.slice().reverse().forEach(city => {
        const li = document.createElement('li');
        li.textContent = city;

        li.addEventListener('click', () => {
            cityInput.value = city;
            suggestionsList.style.display = 'none';
            searchCity(city);
        });

        suggestionsList.appendChild(li);
    });

    if (searchHistory.length) {
        suggestionsList.style.display = 'block';
    }

});



// ............ MAIN FUNCTION ............

async function searchCity(city) {

    if (!city.trim()) {
        console.log("Please Enter your city name");
        alert('Please Enter your city name');
        return;
    }
    console.log("Searching weather for:", city);

    const weatherData = await fetch(
        `https://api.openweathermap.org/data/2.5/weather?q=${city}&appid=${apiKey}&units=metric`
    ).then(res => res.json());
    console.log("Current weather API response:", weatherData);

    if (!searchHistory.includes(city)) {
        searchHistory.push(city);
        localStorage.setItem("weatherHistory", JSON.stringify(searchHistory));
    }

    if (weatherData.cod !== 200) {
        console.log("City not found error");
        alert('City not found');
        return;
    }

    const forecastData = await fetch(
        `https://api.openweathermap.org/data/2.5/forecast?q=${city}&appid=${apiKey}&units=metric`
    ).then(res => res.json());
    console.log("Forecast API response:", forecastData);
    updateForecastCards(forecastData);

    const locationText = document.getElementById('locationText');
    locationText.textContent = weatherData.name;

    // Update cards
    cardElements.temp.textContent = Math.round(weatherData.main.temp) + '°C';
    cardElements.humidity.textContent = weatherData.main.humidity + '%';
    cardElements.wind.textContent = weatherData.wind.speed + ' m/s';
    cardElements.pressure.textContent = weatherData.main.pressure + ' hPa';
    cardElements.feels_like.textContent = Math.round(weatherData.main.feels_like) + '°C';
    currentVisibility = weatherData.visibility;
    cardElements.visibility.textContent =
        weatherData.visibility
            ? (weatherData.visibility / 1000).toFixed(1) + ' km'
            : 'N/A';

    // Update LEFT DETAILS section
    updateLeftWeather(weatherData);

    sun.style.display = "none";
    progressPath.style.strokeDasharray = `0 ${pathLength}`;

    updateSunPosition(
        weatherData.sys.sunrise,
        weatherData.sys.sunset,
        weatherData.timezone
    );
    updateBackground(
        weatherData.sys.sunrise,
        weatherData.sys.sunset,
        weatherData.timezone,
        weatherData.weather[0].main
    );
    console.log("Cards updated successfully");
    hourlyList = forecastData.list.slice(0, 8);
    console.log("Hourly list prepared:", hourlyList);
    showChart('temp');

    suggestionsList.style.display = 'none';
}

function setCurrentDate() {
    const now = new Date();
    const options = { day: '2-digit', month: 'short', year: 'numeric' };
    dateText.textContent = now.toLocaleDateString('en-GB', options);
}
setCurrentDate();

function updateClock() {
    const now = new Date();
    let hours = now.getHours();
    let minutes = now.getMinutes();
    let seconds = now.getSeconds();

    hours = hours < 10 ? '0' + hours : hours;
    minutes = minutes < 10 ? '0' + minutes : minutes;
    seconds = seconds < 10 ? '0' + seconds : seconds;

    timeText.textContent = `🕒 ${hours}:${minutes}:${seconds}`;
}
setInterval(updateClock, 1000);
updateClock();

function updateLeftDate(dateObj) {
    const day = dateObj.toLocaleDateString('en-GB', { day: '2-digit' });
    const month = dateObj.toLocaleDateString('en-GB', { month: 'short' });
    const year = new Date().getFullYear(); // ALWAYS current year

    document.getElementById('dateText').textContent = `${day} ${month} ${year}`;
}

function updateSunPosition(sunriseUTC, sunsetUTC, timezoneOffset) {
    lastSunrise = sunriseUTC;
    lastSunset = sunsetUTC;
    lastTimezone = timezoneOffset;

    const duration = 3000;
    const startTime = performance.now();
    const cityNow = Math.floor(Date.now() / 1000);
    const sunrise = sunriseUTC;
    const sunset = sunsetUTC;

    // ---------- format time in HH:MM AM/PM ----------
    function formatTime(timestamp) {
        const date = new Date((timestamp + timezoneOffset) * 1000);
        let hours = date.getUTCHours();
        const minutes = date.getUTCMinutes().toString().padStart(2, '0');
        const ampm = hours >= 12 ? 'PM' : 'AM';
        hours = hours % 12 || 12;
        return `${hours}:${minutes} ${ampm}`;
    }
    sunriseEl.textContent = formatTime(sunrise);
    sunsetEl.textContent = formatTime(sunset);

    //  Night >> hide sun
    if (cityNow < sunrise || cityNow > sunset) {
        sun.style.display = "none";
        progressPath.style.strokeDasharray = `0 ${pathLength}`;
        return;
    }
    sun.style.display = "block";

    const totalDay = sunset - sunrise;
    let targetProgress = (cityNow - sunrise) / totalDay;
    targetProgress = Math.max(0, Math.min(1, targetProgress));

    let startProgress = 0;
    function animate(now) {

        const elapsed = now - startTime;
        const t = Math.min(elapsed / duration, 1);
        const currentProgress = startProgress + (targetProgress - startProgress) * t;
        const point = fullPath.getPointAtLength(pathLength * currentProgress);

        // ......... SVG ..........
        const svg = document.querySelector('.sun-path');
        const arcRect = arc.getBoundingClientRect();
        const scaleX = arcRect.width / svg.viewBox.baseVal.width;
        const scaleY = arcRect.height / svg.viewBox.baseVal.height;
        sun.style.left = `${point.x * scaleX}px`;
        sun.style.top = `${point.y * scaleY}px`;
        tooltip.style.left = sun.style.left;
        tooltip.style.top = sun.style.top;
        const nowUTC = Math.floor(Date.now() / 1000);
        const localNow = new Date((nowUTC + timezoneOffset) * 1000);
        const progress = Math.min(
            Math.max((nowUTC - sunriseUTC) / (sunsetUTC - sunriseUTC), 0),
            1
        );
        tooltip.innerHTML = `
            Sunrise: ${formatTime(sunriseUTC)}<br>
            Sunset: ${formatTime(sunsetUTC)}<br>
            Day: ${Math.round(currentProgress * 100)}%
            `;
        progressPath.style.strokeDasharray = `${pathLength * currentProgress} ${pathLength}`;

        if (t < 1) requestAnimationFrame(animate);

    }
    requestAnimationFrame(animate);

}


// ......... CARD CLICK EVENTS .........

buttons.forEach(btn => {
    btn.addEventListener('click', (e) => {

        e.stopPropagation();

        buttons.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');

        const type = btn.dataset.type;
        showChart(type);
    });
});

// Forecast day card active system
const forecastContainer = document.querySelector('.forecast-items-container');

forecastContainer.addEventListener('click', (e) => {

    e.stopPropagation();
    const card = e.target.closest('.forecast-item');
    if (!card) return;

    document.querySelectorAll('.forecast-item')
        .forEach(c => c.classList.remove('active'));
    card.classList.add('active');

    const dayKey = card.dataset.day;
    selectedDayData = dailyForecastMap[dayKey];
    selectedDateObj = new Date(selectedDayData[0].dt * 1000);

    updateLeftDate(selectedDateObj);
    updateLeftWeather(selectedDayData[0]);
    updateConditionCards(selectedDayData[0]);
    hourlyList = selectedDayData;

    buttons.forEach(b => b.classList.remove('active'));
    document
        .querySelector('.condition-item[data-type="temp"]')
        .classList.add('active');

    showChart('temp');

});

function createChart(label, data, labels) {
    return new Chart(document.getElementById('weatherChart'), {
        type: 'line',
        data: {
            labels,
            datasets: [{
                label,
                data,
                tension: 0.3,
                spanGaps: true,
                fill: true,
                borderWidth: 3,
                pointRadius: 0,
                borderColor: '#ffffff',
                pointRadius: 0,
                backgroundColor: function (context) {
                    const chart = context.chart;
                    const { ctx, chartArea } = chart;
                    if (!chartArea) return 'rgba(255,255,255,0.1)';
                    const gradient = ctx.createLinearGradient(0, chartArea.top, 0, chartArea.bottom);
                    gradient.addColorStop(0, "rgba(255,255,255,0.4)");
                    gradient.addColorStop(1, "rgba(255,255,255,0.02)");
                    return gradient;
                }
            }]

        },
        options: {
            interaction: {
                mode: 'index',
                intersect: false
            },
            plugins: {
                legend: {
                    labels: { color: 'white' }
                },
                tooltip: {
                    backgroundColor: '#222',
                    titleColor: '#fff',
                    bodyColor: '#fff',
                    borderColor: '#fff',
                    borderWidth: 1
                }
            },

            scales: {
                x: { ticks: { color: 'white' } },
                y: { ticks: { color: 'white' } }
            }
        }
    });
}


// ............ CHART FUNCTION ............

function showChart(type) {
    if (!hourlyList.length && !selectedDayData.length) return;
    console.log("Showing chart for:", type);

    chartContainer.style.display = 'block';

    const sourceData =
        selectedDayData && selectedDayData.length
            ? selectedDayData
            : hourlyList;
    const labels = sourceData.map(f => {
        const date = new Date(f.dt * 1000);
        let hours = date.getHours();
        const ampm = hours >= 12 ? 'PM' : 'AM';
        hours = hours % 12;
        hours = hours ? hours : 12;
        return hours + ' ' + ampm;
    });

    const data = sourceData.map(f => {
        let val;

        if (type === 'temp') val = f?.main?.temp;
        if (type === 'humidity') val = f?.main?.humidity;
        if (type === 'wind') val = f?.wind?.speed;
        if (type === 'pressure') val = f?.main?.pressure;
        if (type === 'feels_like') val = f?.main?.feels_like;
        if (type === 'visibility') val = f?.visibility ?? currentVisibility;

        if (val === undefined || val === null || isNaN(val)) {
            return NaN;
        }

        return Number(val);
    });


    console.log("Chart labels:", labels);
    console.log("Chart data:", data);

    if (chart) {
        chart.destroy();
        console.log("Old chart destroyed");
    }
    chart = createChart(type.toUpperCase(), data, labels);
    console.log("Chart rendered successfully");
}

// ........... UPDATE 7 DAY FORECAST...........
function updateForecastCards(forecastData) {
    dailyForecastMap = {};

    const container = document.querySelector('.forecast-items-container');
    container.innerHTML = '';
    const dailyMap = {};

    forecastData.list.forEach(item => {
        const date = new Date(item.dt * 1000);
        const key = date.toISOString().split('T')[0];
        if (!dailyForecastMap[key]) {
            dailyForecastMap[key] = [];
        }
        dailyForecastMap[key].push(item);
    });

    const days = Object.keys(dailyForecastMap).slice(1, 6); // skip today

    days.forEach(dayKey => {
        const dayItems = dailyForecastMap[dayKey];
        const firstItem = dayItems[0];
        const date = new Date(firstItem.dt * 1000);
        const day = date.toLocaleDateString('en-US', { day: '2-digit' });
        const month = date.toLocaleDateString('en-US', { month: 'short' });
        const icon = getWeatherIcon(firstItem.weather[0].main);
        const temp = Math.round(firstItem.main.temp);

        container.innerHTML += `
        <div class="forecast-item" data-day="${dayKey}">
            <div>${day} ${month}</div>
            <img src="${icon}">
            <div>${temp}°C</div>
        </div>
    `;
    });

}

function updateLeftWeather(item) {
    feelsLikeEl.textContent = Math.round(item.main.feels_like) + '°C';
    humidityEl.textContent = item.main.humidity + '%';
    windEl.textContent = item.wind.speed + ' m/s';
    pressureEl.textContent = item.main.pressure + ' hPa';
}

function updateConditionCards(item) {
    cardElements.temp.textContent = Math.round(item.main.temp) + '°C';
    cardElements.humidity.textContent = item.main.humidity + '%';
    cardElements.wind.textContent = item.wind.speed + ' m/s';
    cardElements.pressure.textContent = item.main.pressure + ' hPa';
    cardElements.feels_like.textContent = Math.round(item.main.feels_like) + '°C';
    const visibilityMeters =
        item.visibility ?? currentVisibility ?? null;

    cardElements.visibility.textContent = visibilityMeters
        ? `${(visibilityMeters / 1000).toFixed(1)} km`
        : 'N/A';
}

document.addEventListener('DOMContentLoaded', () => {
    chartContainer.style.display = 'block';
    chart = createChart('Search city to view chart', [], []);

});

document.addEventListener('click', (e) => {
    if (!e.target.closest('.autocomplete-container') && !e.target.closest('.city-input')) {
        suggestionsList.style.display = 'none';
    }
});

// .......... AUTO LOCATION FUNCTION ..........
function detectUserLocation() {
    navigator.geolocation.getCurrentPosition(async pos => {
        const { latitude, longitude } = pos.coords;

        const res = await fetch(
            `https://api.openweathermap.org/data/2.5/weather?lat=${latitude}&lon=${longitude}&appid=${apiKey}&units=metric`
        );

        const data = await res.json();
        searchCity(data.name);
    }, () => {
        alert("Location access denied ❌");
    });
}

//.............. WELCOME TYPING .............

const popup = document.getElementById("welcomePopup");
const typingText = document.getElementById("typingText");
const startBtn = document.getElementById("startWeather");

const message = "Enable location access to view live weather data .Click below to view☀️🌧️.";

function typeEffect(text, element, duration = 5000) {
    let i = 0;
    const speed = duration / text.length;
    const timer = setInterval(() => {
        element.textContent += text[i];
        i++;
        if (i >= text.length) clearInterval(timer);
    }, speed);
}
window.addEventListener("load", () => {
    typeEffect(message, typingText, 5000);
});

// Button click for auto location
startBtn.addEventListener("click", () => {
    popup.style.display = "none";
    detectUserLocation();
});

document.addEventListener('click', () => {
    buttons.forEach(b => b.classList.remove('active'));
    document.querySelectorAll('.forecast-item')
        .forEach(c => c.classList.remove('active'));
});

function updateBackground(sunriseUTC, sunsetUTC, timezoneOffset, weatherMain) {
    const nowUTC = Math.floor(Date.now() / 1000);
    const cityNow = nowUTC + timezoneOffset;

    const sunrise = sunriseUTC + timezoneOffset;
    const sunset = sunsetUTC + timezoneOffset;

    const sunDetails = document.querySelector('.sun-details');
    const overlay = "linear-gradient(rgba(0,0,0,0.4), rgba(0,0,0,0.4)),";

    let bgImage = '';

    // Decide image based on weather day/night
    if (weatherMain.toLowerCase() === 'thunderstorm') {
        bgImage = "url('Assets/Thunder.jpg')";
    } else if (cityNow >= sunrise && cityNow <= sunset) {
        bgImage = "url('Assets/daytime.jpg')";
    } else {
        bgImage = "url('Assets/nighttime.jpg')";
    }

    sunDetails.style.backgroundImage = `${overlay} ${bgImage}`;
    sunDetails.style.backgroundSize = "cover";
    sunDetails.style.backgroundPosition = "center";
    sunDetails.style.backgroundRepeat = "no-repeat";
    sunDetails.style.color = "#fff";
    sunDetails.style.transition = "background 0.3s ease";
}


function recalculateSunOnResize() {
    if (!lastSunrise || !lastSunset || !lastTimezone) return;
    sun.style.display = "none";
    progressPath.style.strokeDasharray = `0 ${pathLength}`;

    requestAnimationFrame(() => {
        updateSunPosition(lastSunrise, lastSunset, lastTimezone);
    });
}

// Laptop ↔ Mobile resize
window.addEventListener('resize', () => {
    recalculateSunOnResize();
});

// Mobile rotate
window.addEventListener('orientationchange', () => {
    setTimeout(recalculateSunOnResize, 300);
});
