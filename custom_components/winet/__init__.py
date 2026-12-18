"""Integrazione WINET (Stufasmart) per Home Assistant."""

from __future__ import annotations

from dataclasses import dataclass, field
from typing import Any

from pathlib import Path

from homeassistant.components import frontend
from homeassistant.components.http import StaticPathConfig
from homeassistant.config_entries import ConfigEntry
from homeassistant.const import CONF_HOST, Platform
from homeassistant.core import HomeAssistant
from homeassistant.core import callback
from homeassistant.helpers import config_validation as cv
from homeassistant.helpers import device_registry as dr
from homeassistant.helpers import entity_registry as er
from homeassistant.helpers.aiohttp_client import async_get_clientsession
from homeassistant.helpers.typing import ConfigType

from .api import WinetApi, WinetApiError, WinetCloudApi, WinetLocalApi, cloud_unique_id
from .const import CARD_VERSION, CONF_API_KEY, CONF_MODE, DOMAIN, FRONTEND_URL, MODE_CLOUD
from .coordinator import WinetCoordinator

PLATFORMS = [Platform.SENSOR, Platform.SWITCH, Platform.CLIMATE, Platform.NUMBER]

CONFIG_SCHEMA = cv.config_entry_only_config_schema(DOMAIN)


async def async_setup(hass: HomeAssistant, config: ConfigType) -> bool:
    """Registra la card `custom:winet-card` (nessuna risorsa da aggiungere a mano)."""
    folder = Path(__file__).parent / "frontend"
    await hass.http.async_register_static_paths(
        [StaticPathConfig(FRONTEND_URL, str(folder), cache_headers=False)]
    )
    frontend.add_extra_js_url(hass, f"{FRONTEND_URL}/winet-card.js?v={CARD_VERSION}")
    return True


@dataclass
class WinetRuntime:
    """Oggetti condivisi dalle piattaforme."""

    api: WinetApi
    coordinator: WinetCoordinator
    info: dict[str, Any] = field(default_factory=dict)


type WinetConfigEntry = ConfigEntry[WinetRuntime]


async def async_migrate_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    """Versione 1 -> 2: l'id delle voci cloud non contiene piu' la chiave API."""
    if entry.version == 1:
        new_unique_id = entry.unique_id
        if entry.data.get(CONF_MODE) == MODE_CLOUD and entry.unique_id:
            old = entry.unique_id
            new_unique_id = cloud_unique_id(entry.data[CONF_API_KEY])
            if old != new_unique_id:

                @callback
                def _update_entity(reg_entry: er.RegistryEntry) -> dict[str, str] | None:
                    if reg_entry.unique_id.startswith(f"{old}_"):
                        return {"new_unique_id": new_unique_id + reg_entry.unique_id[len(old):]}
                    return None

                await er.async_migrate_entries(hass, entry.entry_id, _update_entity)
                dev_reg = dr.async_get(hass)
                if device := dev_reg.async_get_device(identifiers={(DOMAIN, old)}):
                    dev_reg.async_update_device(
                        device.id, new_identifiers={(DOMAIN, new_unique_id)}
                    )
        hass.config_entries.async_update_entry(entry, unique_id=new_unique_id, version=2)
    return True


async def async_setup_entry(hass: HomeAssistant, entry: WinetConfigEntry) -> bool:
    """Configura una stufa WINET."""
    session = async_get_clientsession(hass)

    api: WinetApi
    info: dict[str, Any] = {}
    if entry.data[CONF_MODE] == MODE_CLOUD:
        api = WinetCloudApi(session, entry.data[CONF_API_KEY])
    else:
        local = WinetLocalApi(session, entry.data[CONF_HOST])
        try:
            info = await local.async_get_info()
        except WinetApiError:
            info = {}  # non bloccante: servono solo per il device
        api = local

    coordinator = WinetCoordinator(hass, entry, api)
    await coordinator.async_config_entry_first_refresh()

    entry.runtime_data = WinetRuntime(api=api, coordinator=coordinator, info=info)
    entry.async_on_unload(entry.add_update_listener(_async_update_listener))

    await hass.config_entries.async_forward_entry_setups(entry, PLATFORMS)
    return True


async def _async_update_listener(hass: HomeAssistant, entry: WinetConfigEntry) -> None:
    await hass.config_entries.async_reload(entry.entry_id)


async def async_unload_entry(hass: HomeAssistant, entry: WinetConfigEntry) -> bool:
    """Rimuove la stufa."""
    return await hass.config_entries.async_unload_platforms(entry, PLATFORMS)
