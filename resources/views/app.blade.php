<!DOCTYPE html>
<html lang="{{ str_replace('_', '-', app()->getLocale()) }}">
    <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1">

        <title inertia>{{ config('app.name', 'EMS') }}</title>
        <meta name="csrf-token" content="{{ csrf_token() }}">

        <!-- Theme & Font Size Detection to prevent FOUC -->
        <script>
            if (localStorage.theme === 'dark' || (!('theme' in localStorage) && window.matchMedia('(prefers-color-scheme: dark)').matches)) {
                document.documentElement.classList.add('dark');
            } else {
                document.documentElement.classList.remove('dark');
            }
            (function () {
                var fs = localStorage.getItem('ems_font_size');
                if (fs !== 'small' && fs !== 'medium' && fs !== 'large') {
                    fs = 'small';
                }
                document.documentElement.setAttribute('data-font-size', fs);
            })();
        </script>

        <!-- Scripts & Styles -->
        @viteReactRefresh
        @vite(['resources/js/app.tsx', 'resources/css/app.css'])
        @inertiaHead
    </head>
    <body class="font-sans antialiased bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 selection:bg-indigo-500 selection:text-white transition-colors duration-200">
        @inertia
    </body>
</html>
