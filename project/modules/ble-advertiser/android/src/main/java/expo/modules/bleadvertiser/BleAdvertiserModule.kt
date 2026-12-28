package expo.modules.bleadvertiser

import android.annotation.SuppressLint
import android.bluetooth.BluetoothManager
import android.bluetooth.le.AdvertiseCallback
import android.bluetooth.le.AdvertiseData
import android.bluetooth.le.AdvertiseSettings
import android.bluetooth.le.BluetoothLeAdvertiser
import android.content.Context
import android.os.ParcelUuid
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.util.UUID

class BleAdvertiserModule : Module() {
  private var advertiser: BluetoothLeAdvertiser? = null
  private var advertiseCallback: AdvertiseCallback? = null

  // Custom manufacturer ID for your app's payload in the scan response
  private val MANUFACTURER_ID = 0xFFFF

  override fun definition() = ModuleDefinition {
    Name("BleAdvertiser")

    AsyncFunction("startAdvertising") { serviceUuid: String, token: String ->
      startAdvertisingInternal(serviceUuid, token)
    }

    AsyncFunction("stopAdvertising") {
      stopAdvertisingInternal()
    }

    OnDestroy {
      stopAdvertisingInternal()
    }
  }

  @SuppressLint("MissingPermission")
  private fun startAdvertisingInternal(serviceUuid: String, token: String): Boolean {
    val context = appContext.reactContext ?: throw Exception("React context is unavailable")
    val bluetoothManager = context.getSystemService(Context.BLUETOOTH_SERVICE) as? BluetoothManager
    val adapter = bluetoothManager?.adapter ?: throw Exception("Bluetooth adapter not available")

    if (!adapter.isEnabled) {
      throw Exception("Bluetooth is turned off")
    }

    advertiser = adapter.bluetoothLeAdvertiser
      ?: throw Exception("BLE advertising is not supported on this device")

    // Stop any existing broadcast before starting a new one
    stopAdvertisingInternal()

    val settings = AdvertiseSettings.Builder()
      .setAdvertiseMode(AdvertiseSettings.ADVERTISE_MODE_LOW_POWER)
      .setTxPowerLevel(AdvertiseSettings.ADVERTISE_TX_POWER_MEDIUM)
      .setConnectable(false)
      .build()

    // Main packet: 128-bit service UUID (takes 18 of the 31 legacy BLE bytes)
    val advertiseData = AdvertiseData.Builder()
      .setIncludeDeviceName(false)
      .addServiceUuid(ParcelUuid(UUID.fromString(serviceUuid)))
      .build()

    // Scan response packet: carries your short user token (max ~16 bytes safe)
    val tokenBytes = token.take(16).toByteArray(Charsets.UTF_8)
    val scanResponse = AdvertiseData.Builder()
      .setIncludeDeviceName(false)
      .addManufacturerData(MANUFACTURER_ID, tokenBytes)
      .build()

    val callback = object : AdvertiseCallback() {
      override fun onStartSuccess(settingsInEffect: AdvertiseSettings?) {
        // Advertising started
      }

      override fun onStartFailure(errorCode: Int) {
        advertiseCallback = null
      }
    }

    advertiseCallback = callback
    advertiser?.startAdvertising(settings, advertiseData, scanResponse, callback)
    return true
  }

  @SuppressLint("MissingPermission")
  private fun stopAdvertisingInternal(): Boolean {
    advertiseCallback?.let { callback ->
      try {
        advertiser?.stopAdvertising(callback)
      } catch (_: Exception) {
        // Ignore if Bluetooth was turned off mid-broadcast
      }
    }
    advertiseCallback = null
    return true
  }
}
