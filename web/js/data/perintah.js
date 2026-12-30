/* Perintah yang disalin pengguna ke terminal. Keduanya cuma membaca. */

export const PERINTAH = {
  windows: `$q={param($c)if(gcm gcim -ea 0){gcim $c}else{gwmi $c}};$p=&$q Win32_Processor|select -First 1;"CPU: $($p.Name)";"ARCH: $($p.DataWidth)";"RAM: $([math]::Round((&$q Win32_ComputerSystem).TotalPhysicalMemory/1GB,1)) GB";&$q Win32_VideoController|%{"GPU: $($_.Name)"};if(gcm Get-PhysicalDisk -ea 0){Get-PhysicalDisk|?{$_.BusType -ne 'USB'}|%{"DISK: $($_.MediaType) $($_.BusType) $([math]::Round($_.Size/1GB)) GB"}}else{&$q Win32_DiskDrive|?{$_.InterfaceType -ne 'USB'}|%{"DISK: $([math]::Round($_.Size/1GB)) GB"}};"OS: $((&$q Win32_OperatingSystem).Caption)"`,
  linux: `grep -m1 "model name" /proc/cpuinfo; grep -om1 -wE "lm" /proc/cpuinfo; grep MemTotal /proc/meminfo; lsblk -dbo TYPE,SIZE,ROTA,RM,NAME; lspci | grep -iE "vga|3d|display"; grep PRETTY_NAME /etc/os-release`
};
