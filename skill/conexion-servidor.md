Skill: Conectar por SSH al servidor ANTIX vía Tailscale
1. Contexto y definición importante
Cuando en esta conversación (o en futuros prompts) el usuario diga:
- "el servidor"
- "el server"
se refiere a la computadora antiX llamada internamente dogoantix, que está en esta red con:
Dato	Valor
Hostname	dogoantix (antiX / Debian 13)
IP LAN	192.168.1.60
IP Tailscale	100.102.23.50
Usuario SSH principal	dogo
Puerto SSH	22
Contraseña sudo de dogo	admin
Toda referencia a "el servidor" apunta a esta máquina física con antiX, no a una PC Windows, no a XAMPP, y no a un servidor en la nube.
2. Qué hace Tailscale aquí
Tailscale crea una red privada virtual cifrada (WireGuard) entre dispositivos. Cada nodo recibe una IP interna del tipo 100.x.y.z que solo funciona dentro de esa red privada (tailnet).
Esto permite que un amigo se conecte por SSH al servidor ANTIX sin abrir puertos en el router y sin exponer la máquina a Internet público.
Flujo:
Amigo (su PC con Tailscale encendido)
        |
        |  Red privada de Tailscale (cifrada)
        v
Servidor ANTIX (100.102.23.50)  <-- "el servidor"
        |
        |  Puerto 22 SSH
        v
Usuario: dogo  (o un usuario invitado)
3. Requisitos previos en el servidor ANTIX
Antes de que nadie se conecte, verificar en "el servidor":
1. Tailscale encendido:
tailscale status
# Debe mostrar la IP 100.102.23.50 y estado activo
2. SSH activo:
sv status ssh        # antiX usa runit
# o
systemctl status ssh
3. Clave SSH autorizada en el usuario de destino:
- Para dogo: /home/dogo/.ssh/authorized_keys
- Para invitado: /home/invitados/<usuario>/.ssh/authorized_keys
4. Contraseña de sudo: si el usuario dogo necesita hacer tareas administrativas, la contraseña es admin (registrada en CREDENCIALES-ERP-LOCAL.md).
4. Cómo dar acceso a un amigo
Opción A: Acceso completo como dogo (tiene sudo, ve todo el contexto)
El amigo te envía su clave pública SSH (archivo .pub, nunca la privada).
Vos la agregás en "el servidor":
cat clave_publica_amigo.pub >> /home/dogo/.ssh/authorized_keys
chmod 600 /home/dogo/.ssh/authorized_keys
Desde entonces, el amigo puede entrar con su clave privada y ver todo: procesos, temperaturas, red, logs, bases de datos, usar sudo (contraseña: admin), etc.
Opción B: Acceso limitado como invitado (recomendado para amigos)
Usar el script ya preparado en "el servidor":
sudo bash ~/bin/crear-invitado.sh <usuario> "ssh-ed25519 AAAA... nombre"
Ejemplo:
sudo bash ~/bin/crear-invitado.sh juan "ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAA... juan-pc"
Esto crea:
- Usuario juan en el grupo invitados.
- Solo clave pública (sin contraseña, sin sudo).
- Sin port forwarding, sin X11, sin acceso a /home/dogo.
- Carpeta de trabajo en /home/invitados/juan/antix-guest/ con script de estado de solo lectura.
5. Cómo se conecta el amigo desde su terminal
Requisitos en la PC del amigo:
- Tailscale instalado y encendido (tailscale up).
- Miembro del mismo tailnet o con acceso compartido al nodo del servidor.
- Su clave privada SSH correspondiente a la clave pública autorizada.
Comando base:
# Como dogo (acceso completo, tiene sudo)
ssh -i ~/.ssh/id_ed25519 dogo@100.102.23.50

# Como invitado (acceso limitado)
ssh -i ~/.ssh/id_ed25519 juan@100.102.23.50
Opcional: crear ~/.ssh/config en la PC del amigo para no escribir todo cada vez:
Host antix
  HostName 100.102.23.50
  User dogo
  IdentityFile ~/.ssh/id_ed25519
  BatchMode yes
  ConnectTimeout 15
Después solo:
ssh antix
6. Ejemplo concreto (copiar y pegar)
Desde Windows PowerShell o terminal Linux/macOS:
ssh -i ~/.ssh/id_ed25519 -o BatchMode=yes -o ConnectTimeout=10 dogo@100.102.23.50 "uptime"
Si responde algo como:
 14:20:00 up 5 days, 3:12,  1 user,  load average: 0.10, 0.05, 0.02
la conexión Tailscale + SSH al servidor ANTIX funciona.
Si necesita usar sudo una vez dentro:
sudo <comando>
# Se le pedirá la contraseña: admin
7. Contexto que obtiene el amigo una vez dentro de "el servidor"
Según el usuario que use, puede ver:
Qué puede ver	Comando ejemplo
Hostname, kernel, uptime	hostname, uname -a, uptime
Carga y procesos	uptime, top, htop, ps aux
Memoria y swap	free -h, cat /proc/meminfo
Temperatura y sensores	cat /sys/class/thermal/thermal_zone*/temp, sensors
Red y puertos abiertos	ip a, ss -tlnp, cat /proc/net/dev
Discos y espacio	df -h, lsblk
Servicios	systemctl list-units, sv status
Estado rápido de invitado	~/antix-guest/estado.sh
Logs API ERP (si es dogo)	tail -f /home/dogo/erp-api/api.log
Si entró como dogo, además puede usar sudo (contraseña: admin) para tareas de administración completa.
8. Seguridad
- Nunca enviar la clave privada (id_ed25519 sin .pub). Solo la .pub.
- Si le das acceso como dogo, el amigo tiene control total de "el servidor" (puede sudo, borrar archivos, etc.). Úsalo solo si es de confianza total.
- La contraseña de sudo de dogo es admin. No se comparte por canales inseguros.
- Para colaboradores o amigos, usa el grupo invitados: sin sudo, sin port forwarding, sin acceso a archivos personales del dueño.
- La IP de Tailscale (100.102.23.50) solo funciona si ambos dispositivos tienen Tailscale encendido y están en el mismo tailnet.
9. Verificación rápida
En "el servidor" (ANTIX):
tailscale status        # ver IP 100.102.23.50 y estado
sv status ssh           # verificar que SSH está activo
Desde la PC del amigo:
ssh -i ~/.ssh/id_ed25519 dogo@100.102.23.50 "echo HOLA_ANTIX"
Si responde HOLA_ANTIX, la conexión está lista.
10. Archivos relacionados en este repositorio
- antix_connect.cmd — script Windows que intenta Tailscale primero y fallback a LAN.
- invitados-impulso.md — procedimiento para crear usuarios invitados en "el servidor".
- conectarse-server-nahu.md — instrucciones para invitados (qué archivo .md deben devolver).
- scripts/crear-invitado.sh — script en "el servidor" para alta de invitados.
- CREDENCIALES-ERP-LOCAL.md — credenciales locales del ERP (incluye contraseña sudo admin). No subir a git.
Nota: Para guardar este archivo en el repositorio y que el agente lo use como skill, necesitas salir de Plan mode y cambiar de agente (por ejemplo, a Code mode), para que pueda escribir el archivo directamente en C:\xampp\htdocs\server-antix\SKILL-ANTIX-SSH-TAILSCALE.md.